import { create } from 'zustand'

export type AppMode = 'login' | 'idle' | 'listening' | 'thinking' | 'responding'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

let _counter = 0
function uniqueId(): string {
  return `msg_${Date.now()}_${++_counter}`
}

interface OniState {
  apiKey: string | null
  mode: AppMode
  messages: Message[]
  thinkingText: string
  streamingText: string
  inputText: string
  screenCapture: string | null
  cameraActive: boolean
  micActive: boolean

  setApiKey: (key: string | null) => void
  setMode: (mode: AppMode) => void
  addMessage: (msg: Omit<Message, 'id' | 'timestamp'>) => void
  setThinkingText: (text: string) => void
  appendStreamingText: (text: string) => void
  resetStreaming: () => void
  commitStreaming: () => void
  setInputText: (text: string) => void
  setScreenCapture: (url: string | null) => void
  setCameraActive: (v: boolean) => void
  setMicActive: (v: boolean) => void
  clearMessages: () => void
}

export const useStore = create<OniState>((set, get) => ({
  apiKey: null,
  mode: 'login',
  messages: [],
  thinkingText: '',
  streamingText: '',
  inputText: '',
  screenCapture: null,
  cameraActive: false,
  micActive: false,

  setApiKey: (key) => set({ apiKey: key, mode: key ? 'idle' : 'login' }),
  setMode: (mode) => set({ mode }),

  addMessage: (msg) =>
    set((state) => ({
      messages: [...state.messages, { ...msg, id: uniqueId(), timestamp: Date.now() }]
    })),

  setThinkingText: (text) => set({ thinkingText: text }),

  appendStreamingText: (text) =>
    set((state) => ({ streamingText: state.streamingText + text })),

  resetStreaming: () => set({ streamingText: '', thinkingText: '' }),

  // Atomically move streaming text into a committed message
  commitStreaming: () =>
    set((state) => {
      const text = state.streamingText.trim()
      if (!text) return { streamingText: '', thinkingText: '' }
      return {
        messages: [...state.messages, { id: uniqueId(), role: 'assistant', content: text, timestamp: Date.now() }],
        streamingText: '',
        thinkingText: ''
      }
    }),

  setInputText: (text) => set({ inputText: text }),
  setScreenCapture: (url) => set({ screenCapture: url }),
  setCameraActive: (v) => set({ cameraActive: v }),
  setMicActive: (v) => set({ micActive: v }),
  clearMessages: () => set({ messages: [] })
}))
