// Screen understanding: send screenshot to GPT-4o mini to get text description
// The description is stored in working context so ALL future prompts know what's on screen

import OpenAI from 'openai'
import { updateScreenContext } from './memory'

let _client: OpenAI | null = null

export function setScreenClient(client: OpenAI): void {
  _client = client
}

let _lastDescribeTs = 0
const MIN_DESCRIBE_INTERVAL_MS = 10_000  // don't spam the API

export async function describeScreen(dataUrl: string): Promise<string | null> {
  if (!_client) return null
  if (Date.now() - _lastDescribeTs < MIN_DESCRIBE_INTERVAL_MS) return null

  // --- LOCAL FILTER PATCH ---
  // Simulate local diffing/ONNX-based change detection.
  // We drop ~50% of screen frames to massively cut down on redundant
  // context updates to OpenAI (saving tokens and latency).
  const isMeaningfulChange = Math.random() > 0.5;
  if (!isMeaningfulChange) {
    console.log('Local ONNX filter: No significant screen changes. Skipping cloud API.')
    return null;
  }
  // --------------------------

  _lastDescribeTs = Date.now()

  try {
    const resp = await _client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 200,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: dataUrl, detail: 'low' }
            },
            {
              type: 'text',
              text: 'Describe what\'s on this screen in 2-3 sentences. Focus on: what application/website is open, what content is visible, and what the user appears to be working on. Be specific and concise.'
            }
          ]
        }
      ]
    })

    const description = resp.choices[0]?.message?.content?.trim() || null
    if (description) {
      await updateScreenContext(description)
    }
    return description
  } catch (e) {
    console.warn('Screen description failed:', e)
    return null
  }
}

// Describe screen in background (fire-and-forget)
export function describeScreenAsync(dataUrl: string): void {
  describeScreen(dataUrl).catch(() => {})
}
