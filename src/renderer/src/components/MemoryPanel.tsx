import { useState, useEffect, useCallback } from 'react'
import { MemoryBubble, getAllBubbles, storeMemory, deleteBubble, BubbleCategory, CATEGORY_COLORS } from '../services/memory'

export function MemoryPanel() {
  const [memories, setMemories] = useState<MemoryBubble[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [newNote, setNewNote] = useState('')
  const [adding, setAdding] = useState(false)
  const [filterCategory, setFilterCategory] = useState<BubbleCategory | 'all'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const all = await getAllBubbles()
    setMemories(all)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 10s to show new memories being created
  useEffect(() => {
    const id = setInterval(load, 10_000)
    return () => clearInterval(id)
  }, [load])

  async function handleAddNote() {
    if (!newNote.trim()) return
    setAdding(true)
    await storeMemory(newNote.trim(), 'semantic', 0.8, ['user-note', 'manual'])
    setNewNote('')
    setAdding(false)
    load()
  }

  async function handleDelete(id: string) {
    await deleteBubble(id)
    load()
  }

  const filtered = memories.filter(m => {
    if (filterCategory !== 'all' && m.category !== filterCategory) return false
    if (query.trim()) {
      const q = query.toLowerCase()
      const text = `${m.title} ${m.content} ${m.entities.join(' ')} ${m.tags.join(' ')}`.toLowerCase()
      return text.includes(q)
    }
    return true
  })

  const categories: (BubbleCategory | 'all')[] = ['all', 'person', 'episode', 'preference', 'note', 'place', 'topic']
  const typeCount = (category: BubbleCategory) => memories.filter(m => m.category === category).length

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="px-6 py-4 border-b border-white/[0.06] flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-white text-base font-semibold">Memory Graph</h2>
            <span className="text-white/30 text-xs">{memories.length} bubbles</span>
          </div>
        </div>

        {/* Category filters */}
        <div className="flex gap-1.5 mb-3 flex-wrap">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`text-[11px] px-2.5 py-1 rounded-lg font-medium transition-all border ${
                filterCategory === cat
                  ? 'bg-white/10 border-white/20 text-white'
                  : 'border-transparent text-white/40 hover:text-white/60 hover:bg-white/[0.04]'
              }`}
              style={cat !== 'all' && filterCategory === cat ? {
                color: CATEGORY_COLORS[cat],
                borderColor: CATEGORY_COLORS[cat] + '50',
                backgroundColor: CATEGORY_COLORS[cat] + '15'
              } : {}}
            >
              {cat === 'all' ? `All (${memories.length})` : `${cat} (${typeCount(cat)})`}
            </button>
          ))}
        </div>

        {/* Search */}
        <input
          type="text"
          placeholder="Search memories..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/25 focus:outline-none focus:border-violet-500/40 transition-all"
        />
      </div>

      {/* Memory list */}
      <div className="flex-1 overflow-y-auto px-6 py-3">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-5 h-5 border-2 border-white/20 border-t-violet-500 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <p className="text-white/30 text-sm">No memories {query ? 'matching your search' : 'yet'}</p>
            <p className="text-white/20 text-xs">Memories are created automatically as you chat</p>
          </div>
        ) : (
          <div className="grid gap-2">
            {filtered.map(m => (
              <MemoryCard key={m.id} memory={m} onDelete={() => handleDelete(m.id)} />
            ))}
          </div>
        )}
      </div>

      {/* Add note */}
      <div className="px-6 pb-4 pt-3 border-t border-white/[0.06] flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add a manual memory..."
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddNote()}
            className="flex-1 bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/25 focus:outline-none focus:border-violet-500/40 transition-all"
          />
          <button
            onClick={handleAddNote}
            disabled={adding || !newNote.trim()}
            className="px-4 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-medium disabled:opacity-30 hover:bg-violet-500 transition-all"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function MemoryCard({ memory, onDelete }: { memory: MemoryBubble; onDelete: () => void }) {
  const color = CATEGORY_COLORS[memory.category]
  const age = formatAge(memory.timestamp)

  return (
    <div className="group flex items-start gap-3 px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-white/[0.08] hover:bg-white/[0.03] transition-all">
      <div
        className="w-2 h-2 rounded-full flex-shrink-0 mt-2"
        style={{ backgroundColor: color }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-white/80 text-sm font-medium truncate">{memory.title}</span>
          <span
            className="text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider flex-shrink-0"
            style={{ color, backgroundColor: color + '15' }}
          >
            {memory.category}
          </span>
        </div>
        <p className="text-white/50 text-xs leading-relaxed line-clamp-2">{memory.content}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-white/30 text-[10px]">{age}</span>
          {memory.entities.length > 0 && (
            <>
              <span className="text-white/20 text-[10px]">|</span>
              <span className="text-white/30 text-[10px] truncate">{memory.entities.slice(0, 3).join(', ')}</span>
            </>
          )}
          {memory.links.length > 0 && (
            <>
              <span className="text-white/20 text-[10px]">|</span>
              <span className="text-white/30 text-[10px]">{memory.links.length} links</span>
            </>
          )}
        </div>
      </div>
      <button
        onClick={onDelete}
        className="w-6 h-6 flex items-center justify-center rounded-md text-white/0 group-hover:text-white/30 hover:!text-white/60 hover:bg-white/10 transition-all flex-shrink-0"
        title="Delete memory"
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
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
