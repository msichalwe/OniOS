import { useState, useEffect, useCallback } from 'react'
import { MemoryBubble, recallMemories, storeMemory, BubbleCategory, CATEGORY_COLORS } from '../services/memory'

interface Props {
  onClose: () => void
}

export function MemoryPanel({ onClose }: Props) {
  const [memories, setMemories] = useState<MemoryBubble[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [newNote, setNewNote] = useState('')
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const results = await recallMemories(query || 'everything', 40)
    setMemories(results)
    setLoading(false)
  }, [query])

  useEffect(() => {
    load()
  }, [load])

  async function handleAddNote() {
    if (!newNote.trim()) return
    setAdding(true)
    await storeMemory(newNote.trim(), 'semantic', 0.8, ['user-note', 'manual'])
    setNewNote('')
    setAdding(false)
    load()
  }

  const typeCount = (category: BubbleCategory) => memories.filter(m => m.category === category).length

  return (
    <div className="absolute inset-x-2 bottom-2 top-2 bg-zinc-950/80 backdrop-blur-3xl rounded-[24px] border border-white/10 flex flex-col z-50 animate-fade-in shadow-2xl overflow-hidden">
      {/* Soft inner glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.05] to-transparent pointer-events-none" />
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white text-sm font-semibold">Memory</span>
          <div className="flex gap-1">
            {(['episode', 'note', 'person', 'place', 'preference', 'topic'] as BubbleCategory[]).map(t => (
              <span key={t} className="text-[9px] px-1.5 py-0.5 rounded-md border font-medium" style={{ color: CATEGORY_COLORS[t], borderColor: CATEGORY_COLORS[t], backgroundColor: `${CATEGORY_COLORS[t]}1A` }}>
                {t[0].toUpperCase()} {typeCount(t)}
              </span>
            ))}
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-all active:scale-95"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Search */}
      <div className="px-4 py-3 border-b border-white/5 flex-shrink-0 z-10">
        <input
          type="text"
          placeholder="Search memories..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/30 transition-all shadow-inner"
        />
      </div>

      {/* Memory list */}
      <div className="flex-1 overflow-y-auto scrollbar-none px-3 py-2 z-10">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-4 h-4 border-2 border-white/20 border-t-violet-500 rounded-full animate-spin" />
          </div>
        ) : memories.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <span className="text-4xl filter drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">🧠</span>
            <p className="text-white/40 text-sm font-medium">No active memories</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1 py-1">
            {memories.map(m => (
              <MemoryCard key={m.id} memory={m} />
            ))}
          </div>
        )}
      </div>

      {/* Add note */}
      <div className="px-4 pb-4 pt-3 border-t border-white/10 flex-shrink-0 bg-white/[0.01] z-10">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add a manual note..."
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddNote()}
            className="flex-1 bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-violet-500/50 transition-all shadow-inner"
          />
          <button
            onClick={handleAddNote}
            disabled={adding || !newNote.trim()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-all active:scale-95 shadow-lg shadow-violet-500/20"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function MemoryCard({ memory }: { memory: MemoryBubble }) {
  const age = formatAge(memory.timestamp)
  const category = memory.category
  const color = CATEGORY_COLORS[category]

  return (
    <div className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-all cursor-default border border-transparent hover:border-white/5 group">
      <span className="text-[10px] px-2 py-0.5 rounded-md border font-bold tracking-wider uppercase flex-shrink-0 mt-0.5 shadow-sm" style={{ color: color, borderColor: color, backgroundColor: `${color}1A`, textShadow: `0 0 10px ${color}` }}>
        {category}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-white/80 text-sm leading-relaxed">{memory.content}</p>
        <div className="flex items-center gap-2 mt-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
          <span className="text-white/50 text-[10px] font-medium">{age}</span>
          <span className="text-white/30 text-[10px]">&bull;</span>
          <span className="text-white/50 text-[10px] font-medium">accessed {memory.accessCount}×</span>
          {memory.tags.length > 0 && (
            <>
              <span className="text-white/30 text-[10px]">&bull;</span>
              <span className="text-white/50 text-[10px] font-medium">{memory.tags.slice(0, 2).join(', ')}</span>
            </>
          )}
        </div>
      </div>
      <div
        className="w-2 h-2 rounded-full bg-violet-400 flex-shrink-0 mt-2 shadow-[0_0_8px_rgba(139,92,246,0.6)]"
        style={{ opacity: 0.3 + (memory.importance * 0.7) }}
        title={`Importance: ${(memory.importance * 100).toFixed(0)}%`}
      />
    </div>
  )
}

function formatAge(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}
