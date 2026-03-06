import { useStore, AppMode } from '../store'
import { clearWorkingMemory } from '../services/memory'
import { stopSpeaking } from '../services/tts'

interface Props {
  activePanel: 'chat' | 'memory'
  onPanelChange: (panel: 'chat' | 'memory') => void
  mode: AppMode
  voiceOn: boolean
  onVoiceModeToggle: () => void
  ttsEnabled: boolean
  onTtsToggle: () => void
}

export function Sidebar({ activePanel, onPanelChange, mode, voiceOn, onVoiceModeToggle, ttsEnabled, onTtsToggle }: Props) {
  const { clearMessages, setApiKey } = useStore()

  const modeLabel: Record<string, string> = {
    idle: 'Ready',
    listening: 'Listening',
    thinking: 'Thinking',
    responding: 'Responding'
  }

  const modeColor: Record<string, string> = {
    idle: 'bg-emerald-500',
    listening: 'bg-green-400',
    thinking: 'bg-amber-400',
    responding: 'bg-violet-500'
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
    <div className="w-16 bg-zinc-950 border-r border-white/[0.06] flex flex-col items-center py-4 gap-1 flex-shrink-0">
      {/* Logo + Status */}
      <div className="flex flex-col items-center gap-2 mb-4">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30 border border-white/20">
          <span className="text-lg font-bold text-white tracking-tighter">O</span>
        </div>
        <div className="flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-full ${modeColor[mode] || 'bg-white/20'} ${mode !== 'idle' ? 'animate-pulse' : ''}`} />
          <span className="text-white/40 text-[8px] font-medium">{modeLabel[mode] || mode}</span>
        </div>
      </div>

      {/* Navigation */}
      <NavButton
        active={activePanel === 'chat'}
        onClick={() => onPanelChange('chat')}
        title="Chat"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </NavButton>

      <NavButton
        active={activePanel === 'memory'}
        onClick={() => onPanelChange('memory')}
        title="Memory"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
          <path d="M8 12h8" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </NavButton>

      <div className="flex-1" />

      {/* Voice mode toggle */}
      <NavButton
        active={voiceOn}
        onClick={onVoiceModeToggle}
        title={voiceOn ? 'Exit voice mode' : 'Voice mode'}
        accent={voiceOn}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="23" />
          <line x1="8" y1="23" x2="16" y2="23" />
        </svg>
      </NavButton>

      {/* TTS toggle */}
      <NavButton
        active={ttsEnabled}
        onClick={onTtsToggle}
        title={ttsEnabled ? 'Voice on' : 'Voice off'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          {ttsEnabled ? (
            <>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </>
          ) : (
            <>
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </>
          )}
        </svg>
      </NavButton>

      {/* Clear */}
      <NavButton onClick={handleClear} title="Clear conversation">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
      </NavButton>

      {/* Logout */}
      <NavButton onClick={handleLogout} title="Logout">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      </NavButton>
    </div>
  )
}

function NavButton({
  onClick, title, children, active, accent
}: {
  onClick: () => void; title: string; children: React.ReactNode; active?: boolean; accent?: boolean
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${
        accent
          ? 'text-white bg-violet-600 shadow-lg shadow-violet-500/30 border border-violet-400/30'
          : active
            ? 'text-white bg-white/10 border border-white/10'
            : 'text-white/40 hover:text-white/80 hover:bg-white/[0.06] border border-transparent'
      }`}
    >
      {children}
    </button>
  )
}
