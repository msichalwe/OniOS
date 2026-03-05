/// <reference types="../../preload/index.d.ts" />
import { useEffect, useCallback, useRef, useState } from 'react'
import { useStore } from './store'
import { LoginScreen } from './components/LoginScreen'
import { TitleBar } from './components/TitleBar'
import { MessageList } from './components/MessageList'
import { ControlBar } from './components/ControlBar'
import { CameraPreview } from './components/CameraPreview'
import { VoiceModeOverlay } from './components/VoiceModeOverlay'
import { MemoryPanel } from './components/MemoryPanel'
import { initOpenAI, streamResponse, ConversationMessage } from './services/openai-realtime'
import { StreamSpeaker, setVoiceEnabled } from './services/tts'
import { describeScreenAsync } from './services/screenUnderstanding'
import { observeCameraAsync } from './services/cameraAwareness'
import { useMic } from './hooks/useMic'
import { useCamera } from './hooks/useCamera'
import { useScreenCapture } from './hooks/useScreenCapture'
import { useVoiceMode } from './hooks/useVoiceMode'

const PROMPTS = [
  "What's on my screen?",
  'Help me focus',
  'What did we talk about?',
  'Describe what you see'
]

export default function App() {
  const store = useStore()
  const {
    apiKey, mode, messages, streamingText, thinkingText,
    setApiKey, setMode,
    addMessage, setThinkingText, appendStreamingText, resetStreaming, commitStreaming,
    setScreenCapture, setCameraActive, setMicActive
  } = store

  const [showMemory, setShowMemory] = useState(false)
  const [voiceOn, setVoiceOn] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)

  const mic = useMic()
  const camera = useCamera()
  const screenCap = useScreenCapture()
  const speakerRef = useRef(new StreamSpeaker())

  const voiceMode = useVoiceMode({
    apiKey: apiKey || '',
    onTranscript: (text) => addMessage({ role: 'user', content: text }),
    onResponse: (delta) => {
      appendStreamingText(delta)
      speakerRef.current.feed(delta)
    },
    onResponseDone: () => {
      commitStreaming()
      speakerRef.current.flush()
      setMode('idle')
    }
  })

  // ── Load saved API key ──────────────────────────────────────────

  useEffect(() => {
    (async () => {
      const saved = await window.api.store.get('oni_api_key') as string | null
      if (saved) { initOpenAI(saved); setApiKey(saved) }
    })()
  }, [])

  // ── Sync TTS ────────────────────────────────────────────────────

  useEffect(() => { setVoiceEnabled(ttsEnabled) }, [ttsEnabled])

  // ── Screen: background description when auto-captured ───────────

  useEffect(() => {
    if (screenCap.lastCapture) {
      setScreenCapture(screenCap.lastCapture)
      describeScreenAsync(screenCap.lastCapture)
    }
  }, [screenCap.lastCapture])

  // ── Camera: periodic awareness observations ─────────────────────

  useEffect(() => {
    if (!camera.active) return

    async function tryCapture(): Promise<string | null> {
      for (let i = 0; i < 10; i++) {
        const f = camera.captureFrame()
        if (f) return f
        await new Promise(r => setTimeout(r, 500))
      }
      return null
    }

    // First observation after camera warms up
    tryCapture().then(f => { if (f) observeCameraAsync(f) })

    // Then every 5 minutes (300s) instead of 30s to save aggressive token costs
    const id = setInterval(async () => {
      const f = await tryCapture()
      if (f) observeCameraAsync(f)
    }, 300_000)

    return () => clearInterval(id)
  }, [camera.active, camera.captureFrame])

  // ── Sync hook states to store ───────────────────────────────────

  useEffect(() => { setCameraActive(camera.active) }, [camera.active])
  useEffect(() => { setMicActive(mic.state === 'active') }, [mic.state])

  useEffect(() => {
    if (voiceMode.state === 'listening') setMode('listening')
    else if (voiceMode.state === 'speaking') setMode('responding')
    else if (voiceOn && voiceMode.state === 'off') setMode('idle')
  }, [voiceMode.state, voiceOn])

  // ── Send a message ──────────────────────────────────────────────

  const handleSend = useCallback(async (text: string) => {
    if (mode === 'thinking' || mode === 'responding') return

    // Voice mode: relay to realtime session
    if (voiceOn && voiceMode.state !== 'off') {
      voiceMode.sendText(text)
      addMessage({ role: 'user', content: text })
      return
    }

    // Add user message to store (NOT to persistent memory — streamResponse handles that)
    addMessage({ role: 'user', content: text })
    resetStreaming()
    speakerRef.current.reset()
    setMode('thinking')

    // Gather multimodal context
    setThinkingText('Capturing screen...')
    const screenData = await screenCap.captureOnce()

    let cameraData: string | null = null
    if (camera.active) {
      for (let i = 0; i < 5; i++) {
        cameraData = camera.captureFrame()
        if (cameraData) break
        await new Promise(r => setTimeout(r, 200))
      }
    }

    // Build conversation history from store messages
    const history: ConversationMessage[] = messages.map(m => ({
      role: m.role,
      content: m.content
    }))

    setMode('responding')

    try {
      for await (const chunk of streamResponse(text, history, cameraData, screenData)) {
        switch (chunk.type) {
          case 'thinking':
            setThinkingText(chunk.text)
            break
          case 'text':
            setThinkingText('')
            appendStreamingText(chunk.text)
            speakerRef.current.feed(chunk.text)
            break
          case 'done':
            speakerRef.current.flush()
            commitStreaming()
            setMode('idle')
            break
          case 'error':
            speakerRef.current.reset()
            commitStreaming()
            addMessage({ role: 'assistant', content: `Error: ${chunk.message}` })
            setMode('idle')
            break
        }
      }
    } catch {
      speakerRef.current.reset()
      commitStreaming()
      setMode('idle')
    }
  }, [mode, voiceOn, voiceMode, camera, screenCap, messages])

  // ── Toggle handlers ─────────────────────────────────────────────

  const handleMicToggle = useCallback(async () => {
    if (mic.state === 'active') {
      mic.stopListening()
    } else {
      await mic.startListening(async (text, isFinal) => {
        if (isFinal && text.trim()) await handleSend(text.trim())
      })
    }
  }, [mic, handleSend])

  const handleCameraToggle = useCallback(async () => {
    if (camera.active) camera.stopCamera()
    else await camera.startCamera()
  }, [camera])

  const handleScreenToggle = useCallback(() => {
    if (screenCap.capturing) screenCap.stopAutoCapture()
    // Drastically throttle to 5 minutes to prevent expensive OpenAI calls
    else screenCap.startAutoCapture(300_000)
  }, [screenCap])

  const handleVoiceModeToggle = useCallback(async () => {
    if (voiceOn) { await voiceMode.stop(); setVoiceOn(false) }
    else { setVoiceOn(true); await voiceMode.start() }
  }, [voiceOn, voiceMode])

  // ── Render ──────────────────────────────────────────────────────

  if (mode === 'login') {
    return (
      <Shell>
        <TitleBar onMemoryOpen={() => { }} />
        <LoginScreen />
      </Shell>
    )
  }

  const isEmpty = messages.length === 0 && !streamingText && !thinkingText

  return (
    <Shell>
      <TitleBar
        onMemoryOpen={() => setShowMemory(true)}
        voiceModeActive={voiceOn}
        onVoiceModeToggle={handleVoiceModeToggle}
      />

      <CameraPreview
        videoRef={camera.videoRef}
        active={camera.active}
        ready={camera.ready}
        onClose={camera.stopCamera}
      />

      {voiceOn ? (
        <VoiceModeOverlay state={voiceMode.state} error={voiceMode.error} onStop={handleVoiceModeToggle} />
      ) : isEmpty ? (
        <EmptyState onSend={handleSend} />
      ) : (
        <MessageList messages={messages} streamingText={streamingText} thinkingText={thinkingText} />
      )}

      {mic.interim && (
        <div className="px-3 py-1 flex-shrink-0">
          <p className="text-white/40 text-xs italic truncate">"{mic.interim}"</p>
        </div>
      )}

      {!voiceOn && (
        <ControlBar
          onSend={handleSend}
          onMicToggle={handleMicToggle}
          onCameraToggle={handleCameraToggle}
          onScreenToggle={handleScreenToggle}
          screenCapturing={screenCap.capturing}
        />
      )}

      {!voiceOn && (
        <div className="flex justify-center pb-1.5">
          <button
            onClick={() => setTtsEnabled(v => !v)}
            className={`flex items-center gap-1 text-[10px] transition-colors ${ttsEnabled ? 'text-violet-400' : 'text-white/20'}`}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              {ttsEnabled ? (
                <><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></>
              ) : (
                <><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></>
              )}
            </svg>
            {ttsEnabled ? 'Voice on' : 'Voice off'}
          </button>
        </div>
      )}

      {showMemory && <MemoryPanel onClose={() => setShowMemory(false)} />}
    </Shell>
  )
}

// ── Shell wrapper ──────────────────────────────────────────────────

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full h-full flex flex-col bg-zinc-950/70 backdrop-blur-3xl rounded-2xl border border-white/10 overflow-hidden relative shadow-2xl">
      {/* Subtle top inner glow */}
      <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none" />
      {children}
    </div>
  )
}

// ── Empty state with quick prompts ─────────────────────────────────

function EmptyState({ onSend }: { onSend: (text: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 px-5 animate-fade-in">
      <div className="flex flex-col items-center gap-3 animate-float block">
        <div className="w-16 h-16 rounded-[20px] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/40 border border-white/20">
          <span className="text-3xl font-bold text-white tracking-tighter">O</span>
        </div>
      </div>

      <div className="text-center mt-2">
        <p className="text-white text-base font-semibold tracking-tight">Hi, I'm Oni</p>
        <p className="text-white/50 text-xs mt-1.5 leading-relaxed max-w-[200px] mx-auto">
          I can see your screen, hear your voice, and remember our context.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full mt-4">
        {PROMPTS.map(p => (
          <button key={p} onClick={() => onSend(p)}
            className="text-center px-2 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-white/70 text-xs font-medium hover:bg-white/[0.08] hover:text-white transition-all hover:-translate-y-0.5"
          >{p}</button>
        ))}
      </div>
    </div>
  )
}
