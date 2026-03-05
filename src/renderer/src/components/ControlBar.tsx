import { useStore } from '../store'

interface Props {
  onSend: (text: string) => void
  onMicToggle: () => void
  onCameraToggle: () => void
  onScreenToggle: () => void
  screenCapturing?: boolean
}

export function ControlBar({ onSend, onMicToggle, onCameraToggle, onScreenToggle, screenCapturing }: Props) {
  const { inputText, setInputText, micActive, cameraActive, mode } = useStore()
  const busy = mode === 'thinking' || mode === 'responding'

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (inputText.trim() && !busy) {
        onSend(inputText.trim())
        setInputText('')
      }
    }
  }

  return (
    <div className="flex flex-col gap-2 px-3 pb-3">
      <div className="flex gap-1.5">
        <Badge label="Mic" active={micActive} onClick={onMicToggle} icon="🎙" />
        <Badge label="Camera" active={cameraActive} onClick={onCameraToggle} icon="📷" />
        <Badge label="Screen" active={!!screenCapturing} onClick={onScreenToggle} icon="🖥" />
      </div>

      <div className="flex gap-2 items-end">
        <textarea
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={micActive ? 'Listening... or type here' : 'Ask Oni anything...'}
          rows={1}
          disabled={busy}
          className="flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-violet-500 resize-none min-h-[38px] max-h-[100px] disabled:opacity-50 transition-all"
        />
        <button
          onClick={() => { if (inputText.trim() && !busy) { onSend(inputText.trim()); setInputText('') } }}
          disabled={!inputText.trim() || busy}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 disabled:opacity-30 hover:opacity-90 transition-opacity flex-shrink-0 shadow shadow-violet-500/30"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
    </div>
  )
}

function Badge({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon: string }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-all ${
        active
          ? 'bg-violet-500/30 border border-violet-500/50 text-violet-300'
          : 'bg-white/5 border border-white/10 text-white/40 hover:text-white/60'
      }`}
    >
      <span>{icon}</span>
      <span>{label}</span>
      {active && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
    </button>
  )
}
