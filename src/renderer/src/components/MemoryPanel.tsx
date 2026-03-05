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
    <div className="absolute inset-0 bg-zinc-900/98 backdrop-blur-xl rounded-2xl border border-white/10 flex flex-col z-50 animate-fade-in">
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
          className="w-6 h-6 flex items-center justify-center rounded-md text-white/40 hover:text-white hover:bg-white/10 transition-all"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-white/5 flex-shrink-0">
        <input
          type="text"
          placeholder="Search memories..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-violet-500 transition-all"
        />
      </div>

      {/* Memory list */}
      <div className="flex-1 overflow-y-auto scrollbar-none px-2 py-1">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-4 h-4 border-2 border-white/20 border-t-violet-500 rounded-full animate-spin" />
          </div>
        ) : memories.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <span className="text-3xl">🧠</span>
            <p className="text-white/40 text-xs">No memories yet</p>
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
      <div className="px-3 pb-3 pt-2 border-t border-white/10 flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add a note to remember..."
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddNote()}
            className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs placeholder:text-white/30 focus:outline-none focus:border-violet-500 transition-all"
          />
          <button
            onClick={handleAddNote}
            disabled={adding || !newNote.trim()}
            className="px-3 py-1.5 rounded-lg bg-violet-600/50 border border-violet-500/30 text-violet-200 text-xs disabled:opacity-40 hover:bg-violet-600/70 transition-all"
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
    <div className="flex items-start gap-2 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors group">
      <span className="text-[9px] px-1.5 py-0.5 rounded border font-medium flex-shrink-0 mt-0.5" style={{ color, borderColor: color, backgroundColor: `${color}1A` }}>
        {category[0].toUpperCase()}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-white/70 text-xs leading-relaxed line-clamp-2">{memory.content}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-white/25 text-[9px]">{age}</span>
          <span className="text-white/25 text-[9px]">·</span>
          <span className="text-white/25 text-[9px]">accessed {memory.accessCount}×</span>
          {memory.tags.length > 0 && (
            <>
              <span className="text-white/25 text-[9px]">·</span>
              <span className="text-white/25 text-[9px]">{memory.tags.slice(0, 2).join(', ')}</span>
            </>
          )}
        </div>
      </div>
      <div
        className="w-1.5 h-1.5 rounded-full bg-violet-500/50 flex-shrink-0 mt-1.5"
        style={{ opacity: memory.importance }}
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
