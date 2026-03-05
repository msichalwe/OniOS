import { RefObject } from 'react'

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>
  active: boolean
  ready: boolean
  onClose: () => void
}

export function CameraPreview({ videoRef, active, ready, onClose }: Props) {
  if (!active) return null

  return (
    <div className="px-3 pb-1 animate-fade-in">
      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black">
        {/* video element must always be in DOM when active so the ref attaches */}
        <video
          ref={videoRef as RefObject<HTMLVideoElement>}
          autoPlay
          muted
          playsInline
          className="w-full h-24 object-cover"
        />

        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />

        <div className="absolute top-1.5 left-2 flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-full ${ready ? 'bg-red-500 animate-pulse' : 'bg-yellow-500'}`} />
          <span className="text-white/60 text-[9px] font-medium">{ready ? 'LIVE' : 'STARTING'}</span>
        </div>

        <button
          onClick={onClose}
          className="absolute top-1 right-1 w-5 h-5 rounded-md bg-black/50 flex items-center justify-center text-white/60 hover:text-white transition-colors"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  )
}
