import OpenAI from 'openai'
import { buildSystemPrompt, persistInteraction } from './memory'
import { getSystemSnapshot, formatSystemContext } from './systemContext'
import { setScreenClient } from './screenUnderstanding'
import { setCameraClient } from './cameraAwareness'

// ── Types ──────────────────────────────────────────────────────────

export type StreamChunk =
  | { type: 'thinking'; text: string }
  | { type: 'text'; text: string }
  | { type: 'done'; fullText: string }
  | { type: 'error'; message: string }

export interface ConversationMessage {
  role: 'user' | 'assistant'
  content: string
}

// ── Singleton client ───────────────────────────────────────────────

let client: OpenAI | null = null

export function initOpenAI(apiKey: string): void {
  client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true })
  setScreenClient(client)
  setCameraClient(client)
}

export function getClient(): OpenAI | null {
  return client
}

// ── Singleton AudioContext (avoids browser limit of ~6) ────────────

let _audioCtx: AudioContext | null = null
function getAudioCtx(): AudioContext {
  if (!_audioCtx || _audioCtx.state === 'closed') {
    _audioCtx = new AudioContext({ sampleRate: 24000 })
  }
  return _audioCtx
}

export function playAudio(pcm16Data: Int16Array[]): void {
  const ctx = getAudioCtx()
  const float32Data = pcm16Data.map(chunk => {
    const f32 = new Float32Array(chunk.length)
    for (let i = 0; i < chunk.length; i++) f32[i] = chunk[i] / 32768
    return f32
  })
  const totalLength = float32Data.reduce((s, a) => s + a.length, 0)
  if (totalLength === 0) return
  const buffer = ctx.createBuffer(1, totalLength, 24000)
  const channel = buffer.getChannelData(0)
  let offset = 0
  for (const chunk of float32Data) {
    channel.set(chunk, offset)
    offset += chunk.length
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  source.start()
}

// ── Realtime WebSocket session (voice mode) ────────────────────────

export class RealtimeSession {
  private ws: WebSocket | null = null
  private micStream: MediaStream | null = null
  private audioCtx: AudioContext | null = null
  private workletNode: AudioWorkletNode | null = null
  private apiKey: string

  public onText: ((text: string) => void) | null = null
  public onAudio: ((pcm: Int16Array) => void) | null = null
  public onError: ((msg: string) => void) | null = null
  public onTranscript: ((text: string) => void) | null = null

  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  async connect(systemPrompt: string): Promise<void> {
    const url = 'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview'
    this.ws = new WebSocket(url, [
      'realtime',
      `openai-insecure-api-key.${this.apiKey}`,
      'openai-beta.realtime-v1'
    ])

    return new Promise((resolve, reject) => {
      if (!this.ws) return reject(new Error('No WebSocket'))

      this.ws.onopen = () => {
        this.send({
          type: 'session.update',
          session: {
            modalities: ['text', 'audio'],
            instructions: systemPrompt,
            voice: 'alloy',
            input_audio_format: 'pcm16',
            output_audio_format: 'pcm16',
            input_audio_transcription: { model: 'whisper-1' },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 800
            }
          }
        })
        resolve()
      }

      this.ws.onmessage = (ev) => this.handleEvent(JSON.parse(ev.data))
      this.ws.onerror = () => { reject(new Error('WebSocket error')); this.onError?.('Connection failed') }
      this.ws.onclose = () => this.cleanup()
    })
  }

  private handleEvent(ev: Record<string, unknown>): void {
    switch (ev.type) {
      case 'response.audio_transcript.delta':
        if (this.onText && ev.delta) this.onText(ev.delta as string)
        break
      case 'response.audio.delta':
        if (this.onAudio && ev.delta) {
          const bin = atob(ev.delta as string)
          const pcm = new Int16Array(bin.length / 2)
          for (let i = 0; i < bin.length; i += 2)
            pcm[i / 2] = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8)
          this.onAudio(pcm)
        }
        break
      case 'conversation.item.input_audio_transcription.completed':
        if (this.onTranscript && ev.transcript) this.onTranscript(ev.transcript as string)
        break
      case 'error':
        this.onError?.((ev.error as Record<string, string>)?.message || 'Unknown error')
        break
    }
  }

  async startMic(): Promise<void> {
    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    this.audioCtx = new AudioContext({ sampleRate: 24000 })
    const source = this.audioCtx.createMediaStreamSource(this.micStream)

    const workletCode = `
      class RecorderProcessor extends AudioWorkletProcessor {
        process(inputs, outputs, parameters) {
          const input = inputs[0]
          if (input.length > 0) {
            const channelData = input[0]
            if (channelData && channelData.length > 0) {
              this.port.postMessage(channelData)
            }
          }
          return true
        }
      }
      registerProcessor('recorder-worklet', RecorderProcessor)
    `
    const blob = new Blob([workletCode], { type: 'application/javascript' })
    const workletUrl = URL.createObjectURL(blob)

    await this.audioCtx.audioWorklet.addModule(workletUrl)
    URL.revokeObjectURL(workletUrl)

    this.workletNode = new AudioWorkletNode(this.audioCtx, 'recorder-worklet')
    source.connect(this.workletNode)
    this.workletNode.connect(this.audioCtx.destination)

    let buffer: number[] = []

    this.workletNode.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        buffer = []
        return
      }

      const f32 = e.data
      for (let i = 0; i < f32.length; i++) {
        buffer.push(Math.max(-32768, Math.min(32767, f32[i] * 32767)))
      }

      // 4096 samples = roughly 170ms at 24kHz
      if (buffer.length >= 4096) {
        const chunk = buffer.splice(0, 4096)
        const pcm = new Int16Array(chunk)
        const bytes = new Uint8Array(pcm.buffer)
        let b64 = ''
        for (let i = 0; i < bytes.length; i += 8192) {
          b64 += String.fromCharCode(...bytes.slice(i, i + 8192))
        }
        this.send({ type: 'input_audio_buffer.append', audio: btoa(b64) })
      }
    }
  }

  stopMic(): void {
    if (this.workletNode) {
      this.workletNode.disconnect()
      this.workletNode.port.close()
      this.workletNode = null
    }
    this.micStream?.getTracks().forEach(t => t.stop())
    this.micStream = null
    this.audioCtx?.close()
    this.audioCtx = null
  }

  sendText(text: string): void {
    this.send({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] }
    })
    this.send({ type: 'response.create' })
  }

  private send(data: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(data))
  }

  disconnect(): void { this.stopMic(); this.ws?.close(); this.ws = null }
  private cleanup(): void { this.stopMic(); this.ws = null }
}

// ── Streaming text+vision response (with full conversation history) ─

const MAX_HISTORY = 30  // max prior messages to send

export async function* streamResponse(
  userMessage: string,
  history: ConversationMessage[],
  cameraFrame: string | null,
  screenCapture: string | null
): AsyncGenerator<StreamChunk> {
  if (!client) { yield { type: 'error', message: 'OpenAI not initialized' }; return }

  // 1. Gather live system context
  yield { type: 'thinking', text: 'Reading environment...' }
  let sysCtx: string | null = null
  try {
    sysCtx = formatSystemContext(await getSystemSnapshot())
  } catch { /* non-fatal */ }

  // 2. Build system prompt (includes recalled memories, screen desc, camera observations)
  yield { type: 'thinking', text: 'Recalling context...' }
  const systemPrompt = await buildSystemPrompt(userMessage, screenCapture, sysCtx)

  // 3. Build messages array — FULL conversation, not just current message
  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt }
  ]

  // Add conversation history (text only — images only on current message)
  const recentHistory = history.slice(-MAX_HISTORY)
  for (const msg of recentHistory) {
    messages.push({ role: msg.role, content: msg.content })
  }

  // Current user message with attached images
  const currentContent: OpenAI.ChatCompletionContentPart[] = [
    { type: 'text', text: userMessage }
  ]

  if (cameraFrame) {
    currentContent.push(
      { type: 'image_url', image_url: { url: cameraFrame, detail: 'low' } },
      { type: 'text', text: '(This is a live camera frame showing who is talking to you.)' }
    )
  }

  if (screenCapture) {
    currentContent.push(
      { type: 'image_url', image_url: { url: screenCapture, detail: 'auto' } },
      { type: 'text', text: '(This is a live screenshot of the user\'s screen right now.)' }
    )
  }

  messages.push({ role: 'user', content: currentContent })

  // 4. Stream
  yield { type: 'thinking', text: 'Thinking...' }

  try {
    const stream = await client.chat.completions.create({
      model: 'gpt-4o',
      stream: true,
      messages,
      max_tokens: 2048
    })

    let fullResponse = ''
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || ''
      if (delta) {
        fullResponse += delta
        yield { type: 'text', text: delta }
      }
    }

    // 5. Persist to long-term memory (single write — App.tsx does NOT write separately)
    await persistInteraction(userMessage, fullResponse)

    yield { type: 'done', fullText: fullResponse }
  } catch (e: unknown) {
    yield { type: 'error', message: e instanceof Error ? e.message : 'Unknown error' }
  }
}
