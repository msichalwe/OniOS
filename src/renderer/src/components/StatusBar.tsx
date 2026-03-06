import { VoiceModeState } from '../hooks/useVoiceMode'

interface Props {
  micActive: boolean
  cameraActive: boolean
  screenCapturing: boolean
  ambientListening: boolean
  onMicToggle: () => void
  onCameraToggle: () => void
  onScreenToggle: () => void
  onAmbientToggle: () => void
  voiceMode: boolean
  voiceModeState: VoiceModeState
  onVoiceModeToggle: () => void
}

export function StatusBar({
  micActive, cameraActive, screenCapturing, ambientListening,
  onMicToggle, onCameraToggle, onScreenToggle, onAmbientToggle,
  voiceMode, voiceModeState
}: Props) {
  return (
    <div
      className="h-12 flex items-center justify-between px-4 border-b border-white/[0.06] flex-shrink-0 bg-zinc-950/50"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: draggable title area */}
      <div className="flex items-center gap-3">
        <span className="text-white/60 text-sm font-medium">Oni</span>
        {voiceMode && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-400 border border-violet-500/30 font-medium">
            Voice Mode: {voiceModeState}
          </span>
        )}
      </div>

      {/* Right: feature toggles */}
      <div
        className="flex items-center gap-1.5"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <FeatureToggle
          label="Ambient"
          active={ambientListening}
          onClick={onAmbientToggle}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 10v3" /><path d="M6 6v11" /><path d="M10 3v18" /><path d="M14 8v7" /><path d="M18 5v13" /><path d="M22 10v3" />
            </svg>
          }
        />
        <FeatureToggle
          label="Mic"
          active={micActive}
          onClick={onMicToggle}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            </svg>
          }
        />
        <FeatureToggle
          label="Camera"
          active={cameraActive}
          onClick={onCameraToggle}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 7l-7 5 7 5V7z" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
          }
        />
        <FeatureToggle
          label="Screen"
          active={screenCapturing}
          onClick={onScreenToggle}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
          }
        />

        <div className="w-px h-5 bg-white/10 mx-1" />

        {/* Window controls */}
        <button
          onClick={() => window.api.window.minimize()}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white/60 hover:bg-white/[0.06] transition-all"
          title="Minimize"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button
          onClick={() => window.api.window.hide()}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white/60 hover:bg-white/[0.06] transition-all"
          title="Close"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  )
}

function FeatureToggle({
  label, active, onClick, icon
}: {
  label: string; active: boolean; onClick: () => void; icon: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
        active
          ? 'bg-violet-500/15 text-violet-400 border border-violet-500/30'
          : 'text-white/40 hover:text-white/60 hover:bg-white/[0.04] border border-transparent'
      }`}
      title={`Toggle ${label}`}
    >
      {icon}
      <span>{label}</span>
      {active && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
    </button>
  )
}
