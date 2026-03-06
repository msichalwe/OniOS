import { RefObject } from 'react'

interface Props {
  cameraActive: boolean
  cameraReady: boolean
  videoRef: RefObject<HTMLVideoElement | null>
  screenCapture: string | null
  onCameraClose: () => void
}

export function MediaPanel({ cameraActive, cameraReady, videoRef, screenCapture, onCameraClose }: Props) {
  if (!cameraActive && !screenCapture) return null

  return (
    <div className="w-72 border-l border-white/[0.06] flex flex-col flex-shrink-0 bg-zinc-950/50 overflow-y-auto">
      {/* Camera feed */}
      {cameraActive && (
        <div className="p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${cameraReady ? 'bg-red-500 animate-pulse' : 'bg-yellow-500'}`} />
              <span className="text-white/60 text-xs font-medium">{cameraReady ? 'Camera Live' : 'Starting...'}</span>
            </div>
            <button
              onClick={onCameraClose}
              className="w-6 h-6 rounded-md flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <div className="relative rounded-xl overflow-hidden border border-white/[0.08] bg-black aspect-[4/3]">
            <video
              ref={videoRef as RefObject<HTMLVideoElement>}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            {!cameraReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Screen capture preview */}
      {screenCapture && (
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/40">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            <span className="text-white/60 text-xs font-medium">Screen Preview</span>
          </div>
          <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-black">
            <img
              src={screenCapture}
              alt="Screen capture"
              className="w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
