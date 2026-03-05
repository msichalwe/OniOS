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
    <div className="flex flex-col items-center justify-center h-full p-6 gap-5">
      {/* Logo */}
      <div className="flex flex-col items-center gap-2">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
          <span className="text-3xl font-bold text-white">O</span>
        </div>
        <h1 className="text-white text-xl font-semibold tracking-tight">Oni</h1>
        <p className="text-white/50 text-xs text-center">Real-time AI assistant</p>
      </div>

      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-white/60 text-xs font-medium">OpenAI API Key</label>
          <input
            type="password"
            placeholder="sk-..."
            value={key}
            onChange={e => setKey(e.target.value)}
            className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
          />
        </div>

        {error && (
          <p className="text-red-400 text-xs">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading || !key.trim()}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 text-white text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-opacity shadow-lg shadow-violet-500/30"
        >
          {loading ? 'Connecting...' : 'Start Oni'}
        </button>
      </form>

      <p className="text-white/30 text-xs text-center">
        Your key is stored locally and never sent anywhere else.
      </p>
    </div>
  )
}
