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
  const { label, color } = stateConfig[state]

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 animate-fade-in relative">
      {/* Deep background glow */}
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full ${color} opacity-[0.05] blur-[60px] pointer-events-none`} />

      {/* Animated orb */}
      <div className="relative flex items-center justify-center mt-4">
        <div className={`absolute w-32 h-32 rounded-full ${color} opacity-20 animate-ping`} style={{ animationDuration: '3s' }} />
        <div className={`absolute w-24 h-24 rounded-full ${color} opacity-30 blur-md ${state === 'listening' ? 'animate-pulse' : ''}`} />
        <div className={`relative w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-[0_0_40px_rgba(139,92,246,0.5)] border border-white/20 ${state === 'speaking' ? 'scale-110' : ''} transition-transform duration-500 ease-out`}>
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

      <div className="text-center mt-4">
        <div className="flex items-center gap-2 justify-center">
          <span className={`w-2 h-2 rounded-full ${color} ${state !== 'error' ? 'animate-pulse' : ''} shadow-[0_0_8px_${color}]`} />
          <span className="text-white/90 text-sm font-semibold tracking-wide">{label}</span>
        </div>
        {state === 'listening' && (
          <p className="text-white/50 text-xs mt-1.5 font-medium">Speak naturally &mdash; I'm listening</p>
        )}
        {state === 'speaking' && (
          <p className="text-white/50 text-xs mt-1.5 font-medium">Oni is responding...</p>
        )}
        {error && (
          <p className="text-red-400 text-xs mt-1.5 font-medium bg-red-500/10 px-3 py-1 rounded-lg inline-block border border-red-500/20">{error}</p>
        )}
      </div>

      <button
        onClick={onStop}
        className="mt-6 px-5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white/70 text-sm font-medium hover:bg-white/10 hover:text-white transition-all active:scale-95 shadow-lg"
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
