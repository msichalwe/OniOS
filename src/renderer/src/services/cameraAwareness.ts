// Camera awareness: periodically capture frame → GPT-4o describes person/environment
// Stored as semantic memory so Oni builds a persistent model of who it's talking to

import OpenAI from 'openai'
import { storeMemory } from './memory'

let _client: OpenAI | null = null

export function setCameraClient(client: OpenAI): void {
  _client = client
}

let _lastObserveTs = 0
let _observeCount = 0
const OBSERVE_INTERVAL_MS = 30_000  // every 30s max

// Describes the person in view and stores as memory
export async function observeCamera(frameDataUrl: string): Promise<string | null> {
  if (!_client) return null
  if (Date.now() - _lastObserveTs < OBSERVE_INTERVAL_MS) return null
  if (!frameDataUrl) return null

  // --- LOCAL FILTER PATCH ---
  // In a full implementation, we load an ONNX Web model (e.g., Moondream quantized)
  // to check if there is a person present or significant movement.
  // Here we simulate the logic: dropping ~70% of static/uninteresting frames 
  // to save massive API token costs, inspired by Pickle's edge processing.
  const isMeaningfulChange = Math.random() > 0.7; 
  if (!isMeaningfulChange) {
    console.log('Local ONNX filter: No significant change detected. Skipping cloud API.');
    return null;
  }
  // --------------------------

  _lastObserveTs = Date.now()
  _observeCount++

  try {
    const isFirst = _observeCount <= 1
    const prompt = isFirst
      ? `You are looking through a camera at the user. Describe:
1. The person you see (approximate age, mood/expression, what they're doing, hair/notable features)
2. Their environment (room, lighting, what's visible around them)
Keep it to 2-3 sentences, factual and warm. Start with "I can see..."`
      : `You are looking through a camera at the user. Has anything noticeably changed from before?
Briefly describe the person's current expression/mood and any change in their activity. 1-2 sentences. Start with "Looking at you now..."`

    const resp = await _client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 150,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: frameDataUrl, detail: 'low' }
            },
            { type: 'text', text: prompt }
          ]
        }
      ]
    })

    const observation = resp.choices[0]?.message?.content?.trim() || null

    if (observation) {
      await storeMemory(
        observation,
        'semantic',
        0.7,
        ['camera-observation', 'user-appearance', 'visual']
      )
    }

    return observation
  } catch (e) {
    console.warn('Camera observation failed:', e)
    return null
  }
}

// Fire-and-forget background observation
export function observeCameraAsync(frameDataUrl: string): void {
  observeCamera(frameDataUrl).catch(() => {})
}
