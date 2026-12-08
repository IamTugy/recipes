import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CookTogetherRoom } from '@recipes/contract'
import { ApiError } from './api'
import { FALLBACK_POLL_MS, RECONNECT_DELAYS_MS, startCookTogetherLive, type CookTogetherLiveDeps } from './cookTogetherLive'
import { testRoom } from './cookTogetherTestRoom'

// A stream the test drives by hand: push rooms into it, end it, fail it.
interface FakeStream {
  push: (room: CookTogetherRoom) => void
  ended: () => void
  close: () => void
  fail: (err: unknown) => void
  signal: AbortSignal
}

function setup({ visible = true }: { visible?: boolean } = {}) {
  const streams: FakeStream[] = []
  let isVisible = visible
  let visibilityListener = () => {}
  const deps = {
    stream: vi.fn<CookTogetherLiveDeps['stream']>(({ onRoom, onEnded, signal }) => new Promise<void>((resolve, reject) => {
      streams.push({ push: onRoom, ended: () => { onEnded(); resolve() }, close: resolve, fail: reject, signal })
    })),
    poll: vi.fn<CookTogetherLiveDeps['poll']>(async () => testRoom({ revision: 9 })),
    onRoom: vi.fn<CookTogetherLiveDeps['onRoom']>(),
    onEnded: vi.fn(),
    isGone: (err: unknown) => err instanceof ApiError && err.status === 404,
    isVisible: () => isVisible,
    onVisibilityChange: (listener: () => void) => { visibilityListener = listener; return () => { visibilityListener = () => {} } },
    onStatus: vi.fn(),
  }
  const stop = startCookTogetherLive(deps)
  const setVisible = (next: boolean) => { isVisible = next; visibilityListener() }
  const latest = () => streams[streams.length - 1]
  return { deps, streams, stop, setVisible, latest }
}

// Lets promise callbacks (a stream closing, a poll resolving) run.
const flush = () => vi.advanceTimersByTimeAsync(0)

describe('startCookTogetherLive', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('applies every pushed room right away, and never polls while the stream is healthy', async () => {
    const { deps, latest } = setup()
    expect(deps.stream).toHaveBeenCalledTimes(1)
    latest().push(testRoom({ revision: 1 }))
    latest().push(testRoom({ revision: 2 }))
    expect(deps.onRoom.mock.calls.map(([room]) => room.revision)).toEqual([1, 2])
    expect(deps.onStatus).toHaveBeenLastCalledWith('live')
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS * 5)
    expect(deps.poll).not.toHaveBeenCalled()
    expect(deps.stream).toHaveBeenCalledTimes(1)
  })

  it('reconnects with backoff after a drop, and the new stream resyncs the room', async () => {
    const { deps, latest } = setup()
    latest().push(testRoom({ revision: 1 }))
    latest().fail(new TypeError('network'))
    await flush()
    expect(deps.onStatus).toHaveBeenLastCalledWith('connecting')
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS[0] - 1)
    expect(deps.stream).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(deps.stream).toHaveBeenCalledTimes(2)
    // The second drop waits longer.
    latest().fail(new TypeError('network'))
    await flush()
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS[1] - 1)
    expect(deps.stream).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(deps.stream).toHaveBeenCalledTimes(3)
    latest().push(testRoom({ revision: 5 }))
    expect(deps.onRoom).toHaveBeenLastCalledWith(testRoom({ revision: 5 }))
  })

  it('reconnects when the server closes the stream (e.g. a deploy)', async () => {
    const { deps, latest } = setup()
    latest().push(testRoom())
    latest().close()
    await flush()
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS[0])
    expect(deps.stream).toHaveBeenCalledTimes(2)
  })

  it('polls slowly only while the stream is down, and stops once it is back', async () => {
    const { deps, latest } = setup()
    deps.stream.mockImplementation(() => Promise.reject(new TypeError('offline')))
    latest().fail(new TypeError('offline'))
    await flush()
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS)
    expect(deps.poll).toHaveBeenCalledTimes(1)
    expect(deps.onRoom).toHaveBeenLastCalledWith(testRoom({ revision: 9 }))
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS)
    expect(deps.poll).toHaveBeenCalledTimes(2)

    // The network comes back: the next attempt connects and polling stops.
    deps.stream.mockRestore()
    const streams: { push: (room: CookTogetherRoom) => void }[] = []
    deps.stream.mockImplementation(({ onRoom }) => new Promise<void>(() => { streams.push({ push: onRoom }) }))
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS.at(-1)!)
    streams[0].push(testRoom({ revision: 10 }))
    const polls = deps.poll.mock.calls.length
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS * 3)
    expect(deps.poll).toHaveBeenCalledTimes(polls)
  })

  it('closes everything in the background and resyncs on coming back', async () => {
    const { deps, latest, setVisible } = setup()
    latest().push(testRoom({ revision: 1 }))
    const first = latest()
    setVisible(false)
    expect(first.signal.aborted).toBe(true)
    expect(deps.onStatus).toHaveBeenLastCalledWith('background')
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS * 4)
    expect(deps.stream).toHaveBeenCalledTimes(1)
    expect(deps.poll).not.toHaveBeenCalled()

    setVisible(true)
    expect(deps.stream).toHaveBeenCalledTimes(2)
    latest().push(testRoom({ revision: 4 }))
    expect(deps.onRoom).toHaveBeenLastCalledWith(testRoom({ revision: 4 }))
  })

  it('does not open a stream when started in the background', () => {
    const { deps } = setup({ visible: false })
    expect(deps.stream).not.toHaveBeenCalled()
  })

  it('ends for good when the server says the room ended', async () => {
    const { deps, latest } = setup()
    latest().ended()
    await flush()
    expect(deps.onEnded).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS * 2)
    expect(deps.stream).toHaveBeenCalledTimes(1)
    expect(deps.poll).not.toHaveBeenCalled()
  })

  it('ends when the room is gone on reconnect', async () => {
    const { deps, latest } = setup()
    latest().fail(new ApiError(404, 'gone'))
    await flush()
    expect(deps.onEnded).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS.at(-1)!)
    expect(deps.stream).toHaveBeenCalledTimes(1)
  })

  it('stopping aborts the stream and ignores anything it still sends', async () => {
    const { deps, latest, stop } = setup()
    const stream = latest()
    stop()
    expect(stream.signal.aborted).toBe(true)
    stream.push(testRoom())
    expect(deps.onRoom).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS.at(-1)!)
    expect(deps.stream).toHaveBeenCalledTimes(1)
  })
})
