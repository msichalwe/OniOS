import { VoiceModeState } from '../hooks/useVoiceMode'

interface Props {
  state: VoiceModeState
  error: string | null
  onStop: () => void
}

const stateConfig: Record<VoiceModeState, { label: string; color: string }> = {
  off: { label: 'Off', color: 'bg-white/10' },
  connecting: { label: 'Connecting...', color: 'bg-yellow-500' },
  listening: { label: 'Listening', color: 'bg-green-500' },
  speaking: { label: 'Speaking', color: 'bg-violet-500' },
  error: { label: 'Error', color: 'bg-red-500' }
}

export function VoiceModeOverlay({ state, error, onStop }: Props) {
  if (state === 'off') return null

  const { label, color } = stateConfig[state]

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 animate-fade-in">
      {/* Animated orb */}
      <div className="relative flex items-center justify-center">
        <div className={`absolute w-24 h-24 rounded-full ${color} opacity-20 ${state !== 'off' ? 'animate-ping' : ''}`} />
        <div className={`absolute w-20 h-20 rounded-full ${color} opacity-10 ${state === 'listening' ? 'animate-pulse' : ''}`} />
        <div className={`w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30 ${state === 'speaking' ? 'scale-110' : ''} transition-transform`}>
          {state === 'listening' && (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          )}
          {state === 'speaking' && (
            <SoundWave />
          )}
          {state === 'connecting' && (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          )}
          {state === 'error' && (
            <span className="text-white text-xl">!</span>
          )}
        </div>
      </div>

      <div className="text-center">
        <div className="flex items-center gap-2 justify-center">
          <span className={`w-2 h-2 rounded-full ${color} ${state !== 'off' && state !== 'error' ? 'animate-pulse' : ''}`} />
          <span className="text-white/80 text-sm font-medium">{label}</span>
        </div>
        {state === 'listening' && (
          <p className="text-white/40 text-xs mt-1">Speak naturally — I'm listening</p>
        )}
        {state === 'speaking' && (
          <p className="text-white/40 text-xs mt-1">Oni is responding...</p>
        )}
        {error && (
          <p className="text-red-400 text-xs mt-1">{error}</p>
        )}
      </div>

      <button
        onClick={onStop}
        className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white/60 text-xs hover:bg-white/15 hover:text-white transition-all"
      >
        Exit voice mode
      </button>
    </div>
  )
}

function SoundWave() {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 2, 1].map((h, i) => (
        <div
          key={i}
          className="w-1 bg-white rounded-full"
          style={{
            height: `${h * 5}px`,
            animation: `sound-wave 0.8s ${i * 0.1}s ease-in-out infinite alternate`
          }}
        />
      ))}
    </div>
  )
}
