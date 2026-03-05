import { useState } from 'react'
import { initOpenAI } from '../services/openai-realtime'
import { useStore } from '../store'

export function LoginScreen() {
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const setApiKey = useStore(s => s.setApiKey)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!key.trim().startsWith('sk-')) {
      setError('Invalid API key — must start with sk-')
      return
    }
    setLoading(true)
    setError('')
    try {
      initOpenAI(key.trim())
      await window.api.store.set('oni_api_key', key.trim())
      setApiKey(key.trim())
    } catch (e) {
      setError('Failed to initialize. Check your key.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex flex-col items-center justify-center h-full p-6 overflow-hidden bg-zinc-950">
      {/* Animated Background Orbs */}
      <div className="absolute top-[-20%] left-[-10%] w-64 h-64 bg-violet-600/30 rounded-full blur-[80px] animate-pulse" style={{ animationDuration: '4s' }} />
      <div className="absolute bottom-[-10%] right-[-10%] w-64 h-64 bg-fuchsia-600/20 rounded-full blur-[80px] animate-pulse" style={{ animationDuration: '6s', animationDelay: '1s' }} />

      <div className="relative w-full max-w-sm flex flex-col items-center gap-6 z-10 animate-fade-in">
        {/* Logo Section */}
        <div className="flex flex-col items-center gap-3 animate-float">
          <div className="w-20 h-20 rounded-[24px] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-violet-500/40 border border-white/10">
            <span className="text-4xl font-bold text-white tracking-tighter">O</span>
          </div>
          <div className="text-center">
            <h1 className="text-white text-3xl font-bold tracking-tight mb-1">Oni OS</h1>
            <p className="text-white/50 text-sm font-medium">Your persistent AI companion</p>
          </div>
        </div>

        {/* Glass Card */}
        <div className="w-full bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-2xl p-6 shadow-2xl">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-white/70 text-xs font-semibold uppercase tracking-wider">OpenAI API Key</label>
              <input
                type="password"
                placeholder="sk-..."
                value={key}
                onChange={e => setKey(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition-all shadow-inner"
              />
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2 animate-fade-in">
                <span className="text-red-400 text-sm mt-0.5">⚠️</span>
                <p className="text-red-400 text-xs font-medium leading-relaxed">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !key.trim()}
              className="mt-2 w-full py-3.5 rounded-xl bg-gradient-to-r from-violet-600 hover:from-violet-500 to-fuchsia-600 hover:to-fuchsia-500 text-white text-sm font-semibold disabled:opacity-40 disabled:pointer-events-none hover:-translate-y-0.5 transition-all shadow-lg shadow-violet-500/30 active:scale-[0.98]"
            >
              {loading ? 'Initializing Core...' : 'Engage'}
            </button>
          </form>

          <p className="mt-5 text-white/30 text-[10px] text-center uppercase tracking-wider font-semibold">
            Stored securely on local keychain
          </p>
        </div>
      </div>
    </div>
  )
}
