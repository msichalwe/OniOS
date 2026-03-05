import { useStore } from '../store'
import { clearWorkingMemory } from '../services/memory'
import { stopSpeaking } from '../services/tts'

interface Props {
  onMemoryOpen: () => void
  voiceModeActive?: boolean
  onVoiceModeToggle?: () => void
}

export function TitleBar({ onMemoryOpen, voiceModeActive, onVoiceModeToggle }: Props) {
  const { mode, clearMessages, setApiKey } = useStore()

  const modeLabel: Record<string, string> = {
    idle: 'Ready',
    listening: 'Listening',
    thinking: 'Thinking',
    responding: 'Responding',
    login: 'Login'
  }

  const modeColor: Record<string, string> = {
    idle: 'bg-white/20',
    listening: 'bg-green-500',
    thinking: 'bg-yellow-500',
    responding: 'bg-violet-500',
    login: 'bg-white/20'
  }

  async function handleClear() {
    stopSpeaking()
    clearMessages()
    await clearWorkingMemory()
  }

  async function handleLogout() {
    stopSpeaking()
    await window.api.store.delete('oni_api_key')
    setApiKey(null)
    clearMessages()
  }

  return (
    <div
      className="relative flex items-center justify-between px-4 py-3 z-10 flex-shrink-0"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Subtle border bottom that spans across */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="flex items-center gap-2.5">
        <div className="w-6 h-6 rounded-[8px] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/40 border border-white/20">
          <span className="text-[11px] font-bold text-white tracking-tighter">O</span>
        </div>
        <span className="text-white text-sm font-semibold tracking-tight">Oni</span>
        <div className="flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-full ${modeColor[mode] || 'bg-white/20'} ${mode !== 'idle' && mode !== 'login' ? 'animate-pulse' : ''}`} />
          <span className="text-white/40 text-[10px]">{modeLabel[mode] || mode}</span>
        </div>
      </div>

      <div
        className="flex items-center gap-1"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* Voice mode toggle */}
        {onVoiceModeToggle && (
          <IconButton
            onClick={onVoiceModeToggle}
            title={voiceModeActive ? 'Exit voice mode' : 'Voice mode'}
            active={voiceModeActive}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </IconButton>
        )}

        {/* Memory panel */}
        <IconButton onClick={onMemoryOpen} title="Memory">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        </IconButton>

        <IconButton onClick={handleClear} title="Clear conversation">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
          </svg>
        </IconButton>

        <IconButton onClick={handleLogout} title="Logout">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </IconButton>

        <IconButton onClick={() => window.api.window.hide()} title="Hide">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({
  onClick,
  title,
  children,
  active
}: {
  onClick: () => void
  title: string
  children: React.ReactNode
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-6 h-6 flex items-center justify-center rounded-md transition-all ${active
          ? 'text-violet-400 bg-violet-500/20 border border-violet-500/30'
          : 'text-white/40 hover:text-white hover:bg-white/10'
        }`}
    >
      {children}
    </button>
  )
}
