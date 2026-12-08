import { describe, expect, it, vi } from 'vitest'
import type { CookTogetherStreamEvent } from '@recipes/contract'
import { ApiError } from './api'
import { parseBlock, readCookTogetherStream } from './cookTogetherStream'
import { testRoom } from './cookTogetherTestRoom'

// A response whose body arrives in the given chunks, split wherever the test likes.
function streamResponse(chunks: string[], status = 200) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } })
}

async function read(chunks: string[], status = 200) {
  const events: CookTogetherStreamEvent[] = []
  const fetchImpl = vi.fn(async () => streamResponse(chunks, status))
  await readCookTogetherStream({
    code: 'ABC234', getToken: async () => 'tok', onEvent: e => { events.push(e) },
    signal: new AbortController().signal, fetchImpl,
  })
  return { events, fetchImpl }
}

const data = (event: CookTogetherStreamEvent) => `data: ${JSON.stringify(event)}\n\n`

describe('readCookTogetherStream', () => {
  it('opens the room stream with the bearer token', async () => {
    const { fetchImpl } = await read([])
    expect(fetchImpl).toHaveBeenCalledWith('/api/cook-together/ABC234/events', expect.objectContaining({
      headers: { Accept: 'text/event-stream', Authorization: 'Bearer tok' },
    }))
  })

  it('hands over each event in order, even when one is split across chunks, and skips pings', async () => {
    const first = data({ type: 'room', change: null, room: testRoom({ revision: 1 }) })
    const second = data({ type: 'room', change: 'task_completed', room: testRoom({ revision: 2 }) })
    const { events } = await read([': connected\n\n', first.slice(0, 20), first.slice(20) + ': ping\n\n' + second.slice(0, 5), second.slice(5), data({ type: 'ended' })])
    expect(events.map(e => (e.type === 'room' ? e.room.revision : e.type))).toEqual([1, 2, 'ended'])
  })

  it('fails with the status when the room cannot be watched', async () => {
    await expect(read([], 403)).rejects.toEqual(new ApiError(403, 'The live updates of room ABC234 failed with 403'))
  })
})

describe('parseBlock', () => {
  it('skips comments, malformed JSON and unknown events', () => {
    expect(parseBlock(': ping')).toBeNull()
    expect(parseBlock('data: {not json')).toBeNull()
    expect(parseBlock('data: {"type":"other"}')).toBeNull()
    expect(parseBlock('data: {"type":"ended"}')).toEqual({ type: 'ended' })
  })
})
