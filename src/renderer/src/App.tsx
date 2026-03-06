/// <reference types="../../preload/index.d.ts" />
import { useEffect, useCallback, useRef, useState } from 'react'
import { useStore } from './store'
import { LoginScreen } from './components/LoginScreen'
import { AppShell } from './components/AppShell'
import { initOpenAI, streamResponse, streamAmbientResponse, ConversationMessage } from './services/openai-realtime'
import { StreamSpeaker, setVoiceEnabled } from './services/tts'
import { describeScreenAsync } from './services/screenUnderstanding'
import { observeCameraAsync } from './services/cameraAwareness'
import { loadWorkingContext } from './services/memory'
import { getSystemSnapshot } from './services/systemContext'
import { startHeartbeat, stopHeartbeat } from './services/heartbeat'
import { useCamera } from './hooks/useCamera'
import { useScreenCapture } from './hooks/useScreenCapture'
import { useVoiceMode } from './hooks/useVoiceMode'
import { useAmbientListening } from './hooks/useAmbientListening'

function formatToolArgs(argsJson: string): string {
  try {
    const args = JSON.parse(argsJson)
    if (args.command) return `\`${args.command}\``
    if (args.path) return args.path
    if (args.target) return args.target
    if (args.query) return `"${args.query}"`
    return argsJson.slice(0, 100)
  } catch {
    return argsJson.slice(0, 100)
  }
}

export default function App() {
  const store = useStore()
  const {
    apiKey, mode, messages, streamingText, thinkingText,
    ambientListening, screenCaptureActive,
    setApiKey, setMode,
    addMessage, setThinkingText, appendStreamingText, resetStreaming, commitStreaming,
    setScreenCapture, setCameraActive, setMicActive,
    setAmbientListening, setScreenCaptureActive, addLog, addTerminalEntry
  } = store

  const [ttsEnabled, setTtsEnabled] = useState(true)
  const [voiceOn, setVoiceOn] = useState(false)

  const camera = useCamera()
  const screenCap = useScreenCapture()
  const ambient = useAmbientListening()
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

  // Load saved API key + start heartbeat
  useEffect(() => {
    (async () => {
      const saved = await window.api.store.get('oni_api_key') as string | null
      if (saved) {
        initOpenAI(saved)
        setApiKey(saved)
        startHeartbeat()
        addLog('Oni initialized')
      }
    })()
    return () => stopHeartbeat()
  }, [])

  // Tray menu toggle listener
  useEffect(() => {
    const unsub = window.api.tray.onToggle((feature, enabled) => {
      if (feature === 'ambient-listening') {
        if (enabled) handleAmbientStart()
        else handleAmbientStop()
      } else if (feature === 'screen-capture') {
        if (enabled) handleScreenStart()
        else handleScreenStop()
      } else if (feature === 'camera') {
        if (enabled) camera.startCamera()
        else camera.stopCamera()
      }
    })
    return unsub
  }, [])

  useEffect(() => { setVoiceEnabled(ttsEnabled) }, [ttsEnabled])

  useEffect(() => {
    if (screenCap.lastCapture) {
      setScreenCapture(screenCap.lastCapture)
      describeScreenAsync(screenCap.lastCapture)
    }
  }, [screenCap.lastCapture])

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
    tryCapture().then(f => { if (f) observeCameraAsync(f) })
    const id = setInterval(async () => {
      const f = await tryCapture()
      if (f) observeCameraAsync(f)
    }, 120_000)
    return () => clearInterval(id)
  }, [camera.active, camera.captureFrame])

  useEffect(() => { setCameraActive(camera.active) }, [camera.active])

  useEffect(() => {
    if (voiceMode.state === 'listening') setMode('listening')
    else if (voiceMode.state === 'speaking') setMode('responding')
    else if (voiceOn && voiceMode.state === 'off') setMode('idle')
  }, [voiceMode.state, voiceOn])

  // Ambient listening handler
  const handleAmbientTranscript = useCallback(async (transcript: string) => {
    addLog(`Ambient heard: "${transcript}"`)
    addMessage({ role: 'system', content: `[Ambient] Heard: "${transcript}"` })

    const ctx = await loadWorkingContext()
    let activeApp: string | null = null
    try {
      const snap = await getSystemSnapshot()
      activeApp = snap.activeApp
    } catch {}

    resetStreaming()
    setMode('responding')

    try {
      for await (const chunk of streamAmbientResponse(transcript, {
        screenContext: ctx.screenContext,
        activeApp
      })) {
        if (chunk.type === 'text') {
          appendStreamingText(chunk.text)
          speakerRef.current.feed(chunk.text)
        } else if (chunk.type === 'tool_call') {
          addMessage({ role: 'system', content: `[Action] ${chunk.name}` })
          addLog(`Ambient action: ${chunk.name}`)
        } else if (chunk.type === 'tool_result') {
          addMessage({ role: 'system', content: `[Result] ${chunk.name}: ${chunk.result}` })
        } else if (chunk.type === 'done') {
          speakerRef.current.flush()
          commitStreaming()
          setMode('idle')
        }
      }
    } catch {
      commitStreaming()
      setMode('idle')
    }
    if (store.streamingText === '') setMode('idle')
  }, [])

  const handleAmbientStart = useCallback(async () => {
    await ambient.start(handleAmbientTranscript)
    setAmbientListening(true)
    window.api.tray.sync('ambient-listening', true)
    addLog('Ambient listening started')
  }, [ambient, handleAmbientTranscript])

  const handleAmbientStop = useCallback(() => {
    ambient.stop()
    setAmbientListening(false)
    window.api.tray.sync('ambient-listening', false)
    addLog('Ambient listening stopped')
  }, [ambient])

  const handleScreenStart = useCallback(() => {
    screenCap.startAutoCapture(60_000)
    setScreenCaptureActive(true)
    window.api.tray.sync('screen-capture', true)
  }, [screenCap])

  const handleScreenStop = useCallback(() => {
    screenCap.stopAutoCapture()
    setScreenCaptureActive(false)
    window.api.tray.sync('screen-capture', false)
  }, [screenCap])

  // Send a message
  const handleSend = useCallback(async (text: string) => {
    if (mode === 'thinking' || mode === 'responding') return

    if (voiceOn && voiceMode.state !== 'off') {
      voiceMode.sendText(text)
      addMessage({ role: 'user', content: text })
      return
    }

    addMessage({ role: 'user', content: text })
    resetStreaming()
    speakerRef.current.reset()
    setMode('thinking')

    setThinkingText('Capturing context...')
    const screenData = await screenCap.captureOnce()

    let cameraData: string | null = null
    if (camera.active) {
      for (let i = 0; i < 5; i++) {
        cameraData = camera.captureFrame()
        if (cameraData) break
        await new Promise(r => setTimeout(r, 200))
      }
    }

    const history: ConversationMessage[] = messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))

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
          case 'tool_call':
            commitStreaming()
            addMessage({ role: 'system', content: `[Action] ${chunk.name}: ${formatToolArgs(chunk.args)}` })
            addTerminalEntry({ command: `${chunk.name} ${formatToolArgs(chunk.args)}`, output: '...', cwd: '~' })
            addLog(`Tool: ${chunk.name}`)
            break
          case 'tool_result':
            addMessage({ role: 'system', content: `[Result] ${chunk.name}: ${chunk.result}` })
            resetStreaming()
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
            addLog(`Error: ${chunk.message}`)
            setMode('idle')
            break
        }
      }
    } catch (e) {
      speakerRef.current.reset()
      commitStreaming()
      setMode('idle')
    }
  }, [mode, voiceOn, voiceMode, camera, screenCap, messages])

  const handleCameraToggle = useCallback(async () => {
    if (camera.active) {
      camera.stopCamera()
      window.api.tray.sync('camera', false)
    } else {
      await camera.startCamera()
      window.api.tray.sync('camera', true)
    }
  }, [camera])

  const handleScreenToggle = useCallback(() => {
    if (screenCaptureActive) handleScreenStop()
    else handleScreenStart()
  }, [screenCaptureActive, handleScreenStart, handleScreenStop])

  const handleAmbientToggle = useCallback(async () => {
    if (ambientListening) handleAmbientStop()
    else await handleAmbientStart()
  }, [ambientListening, handleAmbientStart, handleAmbientStop])

  const handleVoiceModeToggle = useCallback(async () => {
    if (voiceOn) { await voiceMode.stop(); setVoiceOn(false) }
    else { setVoiceOn(true); await voiceMode.start() }
  }, [voiceOn, voiceMode])

  if (mode === 'login') return <LoginScreen />

  return (
    <AppShell
      onSend={handleSend}
      camera={camera}
      screenCapture={screenCap.lastCapture}
      onCameraToggle={handleCameraToggle}
      onScreenToggle={handleScreenToggle}
      onAmbientToggle={handleAmbientToggle}
      onVoiceModeToggle={handleVoiceModeToggle}
      voiceOn={voiceOn}
      voiceModeState={voiceMode.state}
      voiceModeError={voiceMode.error}
      ttsEnabled={ttsEnabled}
      onTtsToggle={() => setTtsEnabled(v => !v)}
    />
  )
}
