import { cookTogetherStreamEventSchema, type CookTogetherStreamEvent } from '@recipes/contract'
import { ApiError } from './api'

// Reads GET /api/cook-together/:code/events. A fetch rather than EventSource, because EventSource can't send the
// Authorization header the API wants, and the Android WebView streams a fetch body just the same.
export async function readCookTogetherStream({ code, getToken, onEvent, signal, fetchImpl = fetch }: {
  code: string
  getToken: () => Promise<string | null>
  onEvent: (event: CookTogetherStreamEvent) => void
  signal: AbortSignal
  fetchImpl?: typeof fetch
}): Promise<void> {
  const token = await getToken()
  const res = await fetchImpl(`/api/cook-together/${encodeURIComponent(code)}/events`, {
    headers: { Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    cache: 'no-store',
    signal,
  })
  if (!res.ok || !res.body) throw new ApiError(res.status, `The live updates of room ${code} failed with ${res.status}`)

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += value
    const blocks = buffer.split(/\r?\n\r?\n/)
    buffer = blocks.pop() ?? ''
    for (const block of blocks) {
      const event = parseBlock(block)
      if (event) onEvent(event)
    }
  }
}

// One SSE message: its `data:` lines joined. Comments (`: ping`) and anything that isn't a known event are skipped.
export function parseBlock(block: string): CookTogetherStreamEvent | null {
  const data = block
    .split(/\r?\n/)
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice('data:'.length).replace(/^ /, ''))
    .join('\n')
  if (!data) return null
  try {
    const parsed = cookTogetherStreamEventSchema.safeParse(JSON.parse(data))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
