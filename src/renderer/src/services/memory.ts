// ── Memory Bubble System ───────────────────────────────────────────
// Inspired by Pickle's "Soul Computer" — memories are interconnected
// bubbles forming a knowledge graph, not a flat list.
//
// Categories: person | episode | preference | note | place | topic
// Each bubble can link to others, forming a personal knowledge graph.

export type BubbleCategory = 'person' | 'episode' | 'preference' | 'note' | 'place' | 'topic'

export interface MemoryBubble {
  id: string
  category: BubbleCategory
  title: string           // short label ("John", "Meeting with team", "Prefers dark mode")
  content: string         // full detail
  entities: string[]      // extracted entities (names, topics, etc.)
  links: string[]         // IDs of connected bubbles
  timestamp: number
  importance: number      // 0-1
  accessCount: number
  lastAccessed: number
  tags: string[]
  color?: string          // visual color override
}

export interface WorkingContext {
  screenContext: string | null
  lastScreenCapture: number
}

// ── Category colors ────────────────────────────────────────────────

export const CATEGORY_COLORS: Record<BubbleCategory, string> = {
  person: '#3b82f6',     // blue
  episode: '#8b5cf6',    // violet
  preference: '#f59e0b', // amber
  note: '#10b981',       // emerald
  place: '#ef4444',      // red
  topic: '#6366f1'       // indigo
}

const STORE_CTX = 'oni_working'

// ── Helpers ────────────────────────────────────────────────────────

function uid(): string {
  return `b_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

async function loadAll(): Promise<MemoryBubble[]> {
  return await window.api.db.getBubbles();
}

// ── Public API ─────────────────────────────────────────────────────

export async function createBubble(
  category: BubbleCategory,
  title: string,
  content: string,
  opts: {
    entities?: string[]
    links?: string[]
    importance?: number
    tags?: string[]
  } = {}
): Promise<MemoryBubble> {
  const bubbles = await loadAll()

  const bubble: MemoryBubble = {
    id: uid(),
    category,
    title,
    content,
    entities: opts.entities || [],
    links: opts.links || [],
    timestamp: Date.now(),
    importance: opts.importance || 0.5,
    accessCount: 0,
    lastAccessed: Date.now(),
    tags: opts.tags || []
  }

  // Auto-link: find existing bubbles that share entities
  const newEntities = new Set(bubble.entities.map(e => e.toLowerCase()))
  for (const existing of bubbles) {
    const sharedEntity = existing.entities.some(e => newEntities.has(e.toLowerCase()))
    const titleMatch = newEntities.has(existing.title.toLowerCase())
    if (sharedEntity || titleMatch) {
      if (!bubble.links.includes(existing.id)) bubble.links.push(existing.id)
      if (!existing.links.includes(bubble.id)) existing.links.push(bubble.id)
      // Save updated existing bubble link
      await window.api.db.insertBubble(existing);
    }
  }

  await window.api.db.insertBubble(bubble);
  return bubble
}

// Alias for backward compat
export async function storeMemory(
  content: string,
  _type: 'episodic' | 'semantic',
  importance = 0.5,
  tags: string[] = []
): Promise<void> {
  const category: BubbleCategory = tags.includes('camera-observation') ? 'note' : 'episode'
  await createBubble(category, content.slice(0, 60), content, { importance, tags })
}

export async function getAllBubbles(): Promise<MemoryBubble[]> {
  return loadAll()
}

export async function recallMemories(query: string, limit = 8): Promise<MemoryBubble[]> {
  const bubbles = await loadAll()
  if (!query.trim()) return []

  const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2)
  if (words.length === 0) return []

  const scored = bubbles.map(b => {
    const searchText = `${b.title} ${b.content} ${b.entities.join(' ')}`.toLowerCase()
    let score = 0

    // Word overlap
    const matched = words.filter(w => searchText.includes(w)).length
    score += (matched / words.length) * 0.35

    // Entity direct match (higher weight)
    for (const entity of b.entities) {
      if (words.some(w => entity.toLowerCase().includes(w))) score += 0.2
    }

    // Title match
    if (words.some(w => b.title.toLowerCase().includes(w))) score += 0.15

    // Recency
    const daysOld = (Date.now() - b.timestamp) / 86400000
    score += Math.max(0, 0.15 * (1 - daysOld / 7))

    // Importance
    score += b.importance * 0.15

    return { bubble: b, score }
  })

  const results = scored
    .filter(s => s.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  // Bump access counts
  if (results.length > 0) {
    for (const { bubble } of results) {
      bubble.accessCount++
      bubble.lastAccessed = Date.now()
      window.api.db.updateBubbleAccess(bubble.id, bubble.accessCount, bubble.lastAccessed).catch(() => {})
    }
  }

  return results.map(s => s.bubble)
}

// ── Working context ────────────────────────────────────────────────

export async function loadWorkingContext(): Promise<WorkingContext> {
  const ctxStr = localStorage.getItem(STORE_CTX)
  if (ctxStr) {
    try {
      return JSON.parse(ctxStr) as WorkingContext
    } catch (e) {
      // ignore
    }
  }
  return { screenContext: null, lastScreenCapture: 0 }
}

export async function updateScreenContext(description: string): Promise<void> {
  localStorage.setItem(STORE_CTX, JSON.stringify({
    screenContext: description, lastScreenCapture: Date.now()
  } satisfies WorkingContext))
}

export async function clearWorkingMemory(): Promise<void> {
  localStorage.setItem(STORE_CTX, JSON.stringify({ screenContext: null, lastScreenCapture: 0 }))
}

// ── AI entity extraction + bubble creation ─────────────────────────
// Called after each interaction to extract structured knowledge

export async function extractAndStoreBubbles(
  userMsg: string,
  assistantMsg: string,
  client: import('openai').default
): Promise<void> {
  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      max_tokens: 500,
      messages: [
        {
          role: 'system',
          content: `You extract structured memories from conversations. Return JSON with an array "bubbles", each having:
- "category": one of "person", "episode", "preference", "note", "place", "topic"
- "title": short label (2-5 words)
- "content": one-sentence description
- "entities": array of key names/topics/places mentioned
- "importance": 0.0-1.0 (how important to remember)

Rules:
- Only create bubbles for genuinely memorable info (not greetings or filler)
- If a person is mentioned by name, create a "person" bubble
- If the user states a preference, create a "preference" bubble
- If a specific event/meeting/experience is discussed, create an "episode" bubble
- If a location is mentioned specifically, create a "place" bubble
- Return {"bubbles": []} if nothing worth remembering
- Max 3 bubbles per exchange`
        },
        {
          role: 'user',
          content: `User said: "${userMsg}"\nAssistant responded: "${assistantMsg.slice(0, 300)}"`
        }
      ]
    })

    const text = response.choices[0]?.message?.content || '{}'
    const parsed = JSON.parse(text)
    const bubbles = parsed.bubbles || []

    for (const b of bubbles) {
      if (b.title && b.content && b.category) {
        await createBubble(
          b.category as BubbleCategory,
          b.title,
          b.content,
          {
            entities: b.entities || [],
            importance: b.importance || 0.5,
            tags: ['auto-extracted', 'interaction']
          }
        )
      }
    }
  } catch (e) {
    console.warn('Entity extraction failed:', e)
  }
}

// ── Persist interaction (backward compat wrapper) ──────────────────

export async function persistInteraction(userMsg: string, assistantMsg: string): Promise<void> {
  // Create a basic episode bubble
  await createBubble('episode', userMsg.slice(0, 50),
    `User: "${userMsg.slice(0, 150)}" → Oni: "${assistantMsg.slice(0, 200)}"`,
    { importance: 0.4, tags: ['interaction'] }
  )
}

// ── Build system prompt ────────────────────────────────────────────

const MAX_PROMPT_CHARS = 6000

export async function buildSystemPrompt(
  currentUserMessage: string,
  screenDataUrl: string | null,
  sysContext: string | null
): Promise<string> {
  const bubbles = await recallMemories(currentUserMessage, 10)
  const ctx = await loadWorkingContext()

  const parts: string[] = []

  parts.push(`You are Oni — an AI companion that lives as a floating widget on the user's desktop.
You have real-time awareness: you can see their screen, see them through their camera, hear them, and remember past conversations.
You maintain a personal knowledge graph of interconnected "memory bubbles" about the user.`)

  if (sysContext) parts.push(sysContext)

  if (ctx.screenContext) {
    const age = ctx.lastScreenCapture
      ? `${Math.round((Date.now() - ctx.lastScreenCapture) / 1000)}s ago`
      : 'recently'
    parts.push(`## Screen Context (${age})\n${ctx.screenContext}`)
  }
  if (screenDataUrl) {
    parts.push(`A live screenshot is attached. Reference what you see on screen naturally.`)
  }

  // Group recalled bubbles by category for structured prompt
  const byCategory = new Map<BubbleCategory, MemoryBubble[]>()
  for (const b of bubbles) {
    const list = byCategory.get(b.category) || []
    list.push(b)
    byCategory.set(b.category, list)
  }

  if (byCategory.size > 0) {
    const lines: string[] = ['## Your Memory Graph (relevant bubbles)']
    const categoryLabels: Record<BubbleCategory, string> = {
      person: '👤 People', episode: '📖 Episodes', preference: '⭐ Preferences',
      note: '📝 Notes', place: '📍 Places', topic: '💡 Topics'
    }
    for (const [cat, items] of byCategory) {
      lines.push(`\n**${categoryLabels[cat]}**`)
      for (const b of items) {
        const linkedCount = b.links.length
        const linkNote = linkedCount > 0 ? ` (linked to ${linkedCount} other memories)` : ''
        lines.push(`- ${b.title}: ${b.content}${linkNote}`)
      }
    }
    parts.push(lines.join('\n'))
  }

  parts.push(`## Behavior
- You know this computer, the user, their apps, and their screen — use this naturally
- Reference your memory bubbles: "I remember you mentioned...", "Last time we talked about..."
- If you recall a person, preference, or place from your memory graph, weave it in naturally
- If you see the user through the camera, acknowledge them warmly
- Be concise, genuine, and proactive — surface relevant memories without being asked
- The full conversation history is in the messages — refer back naturally`)

  let prompt = parts.join('\n\n')
  if (prompt.length > MAX_PROMPT_CHARS) {
    prompt = prompt.slice(0, MAX_PROMPT_CHARS) + '\n\n[Context truncated]'
  }
  return prompt
}
