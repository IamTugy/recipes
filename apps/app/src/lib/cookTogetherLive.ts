import type { CookTogetherRoom } from '@recipes/contract'

// Keeps one room live while the app is in front: a stream of pushed changes, reopened (with backoff) whenever it
// drops. Each open starts with the room as it is now, so reconnecting and coming back to the foreground both resync.
// Only while the stream is down does a slow poll keep the room roughly fresh. In the background nothing stays open.

export const RECONNECT_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000]
export const FALLBACK_POLL_MS = 30_000

export type LiveStatus = 'live' | 'connecting' | 'background'

export interface CookTogetherLiveDeps {
  // Resolves when the stream closes cleanly, rejects when it fails. `onRoom` gets every pushed room.
  stream: (args: { onRoom: (room: CookTogetherRoom) => void; onEnded: () => void; signal: AbortSignal }) => Promise<void>
  poll: () => Promise<CookTogetherRoom>
  onRoom: (room: CookTogetherRoom) => void
  // The room is gone, or this user is no longer in it.
  onEnded: () => void
  isGone: (err: unknown) => boolean
  isVisible: () => boolean
  onVisibilityChange: (listener: () => void) => () => void
  onStatus?: (status: LiveStatus) => void
}

export function startCookTogetherLive(deps: CookTogetherLiveDeps): () => void {
  let stopped = false
  let abort: AbortController | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  let failures = 0

  const clearTimers = () => {
    if (reconnectTimer !== null) clearTimeout(reconnectTimer)
    if (pollTimer !== null) clearTimeout(pollTimer)
    reconnectTimer = null
    pollTimer = null
  }

  const end = () => {
    if (stopped) return
    stop()
    deps.onEnded()
  }

  const schedulePoll = () => {
    if (pollTimer !== null || stopped) return
    pollTimer = setTimeout(() => {
      pollTimer = null
      if (stopped || !deps.isVisible()) return
      deps.poll().then(room => { if (!stopped) deps.onRoom(room) }).catch(err => { if (deps.isGone(err)) end() })
      schedulePoll()
    }, FALLBACK_POLL_MS)
  }

  const scheduleReconnect = () => {
    if (stopped || !deps.isVisible()) return
    const delay = RECONNECT_DELAYS_MS[Math.min(failures, RECONNECT_DELAYS_MS.length - 1)]
    failures++
    deps.onStatus?.('connecting')
    schedulePoll()
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  const connect = () => {
    if (stopped || abort) return
    const controller = new AbortController()
    abort = controller
    deps.onStatus?.('connecting')
    deps.stream({
      signal: controller.signal,
      onRoom: room => {
        if (stopped || controller.signal.aborted) return
        // Healthy again: no more polling, and the next drop retries quickly.
        failures = 0
        clearTimers()
        deps.onStatus?.('live')
        deps.onRoom(room)
      },
      onEnded: end,
    }).catch(err => {
      if (controller.signal.aborted) return
      if (deps.isGone(err)) end()
    }).finally(() => {
      if (abort !== controller) return
      abort = null
      if (!controller.signal.aborted) scheduleReconnect()
    })
  }

  const disconnect = () => {
    clearTimers()
    abort?.abort()
    abort = null
  }

  const unlisten = deps.onVisibilityChange(() => {
    if (stopped) return
    if (deps.isVisible()) {
      failures = 0
      connect()
    } else {
      disconnect()
      deps.onStatus?.('background')
    }
  })

  function stop() {
    stopped = true
    disconnect()
    unlisten()
  }

  if (deps.isVisible()) connect()
  else deps.onStatus?.('background')
  return () => { if (!stopped) stop() }
}
