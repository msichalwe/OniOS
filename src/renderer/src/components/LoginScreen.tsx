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
      setError('Invalid API key - must start with sk-')
      return
    }
    setLoading(true)
    setError('')
    try {
      initOpenAI(key.trim())
      await window.api.store.set('oni_api_key', key.trim())
      setApiKey(key.trim())
    } catch {
      setError('Failed to initialize. Check your key.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full h-full flex items-center justify-center bg-zinc-950 rounded-xl overflow-hidden border border-white/[0.06]">
      {/* Background effects */}
      <div className="absolute top-[-20%] left-[20%] w-96 h-96 bg-violet-600/15 rounded-full blur-[100px]" />
      <div className="absolute bottom-[-10%] right-[20%] w-96 h-96 bg-fuchsia-600/10 rounded-full blur-[100px]" />

      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-8 px-8 animate-fade-in">
        {/* Logo */}
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-violet-500/30 border border-white/10">
            <span className="text-4xl font-bold text-white">O</span>
          </div>
          <div className="text-center">
            <h1 className="text-white text-3xl font-bold tracking-tight">Oni</h1>
            <p className="text-white/40 text-sm mt-1">Your persistent AI companion</p>
          </div>
        </div>

        {/* Login card */}
        <div className="w-full bg-white/[0.03] border border-white/[0.08] rounded-2xl p-8">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-white/50 text-xs font-semibold uppercase tracking-wider">OpenAI API Key</label>
              <input
                type="password"
                placeholder="sk-..."
                value={key}
                onChange={e => setKey(e.target.value)}
                className="w-full bg-black/20 border border-white/[0.08] rounded-xl px-4 py-3.5 text-white text-sm placeholder:text-white/25 focus:outline-none focus:border-violet-500/40 focus:ring-1 focus:ring-violet-500/20 transition-all"
              />
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 animate-fade-in">
                <p className="text-red-400 text-xs">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !key.trim()}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold disabled:opacity-30 hover:opacity-90 transition-all shadow-lg shadow-violet-500/20 active:scale-[0.98]"
            >
              {loading ? 'Connecting...' : 'Connect'}
            </button>
          </form>

          <p className="mt-5 text-white/20 text-[10px] text-center uppercase tracking-wider font-medium">
            Stored securely in your OS keychain
          </p>
        </div>
      </div>
    </div>
  )
}
