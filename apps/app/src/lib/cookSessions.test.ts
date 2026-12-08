import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkActiveCookSession } from './cookSessions'

const getToken = async () => 'token'
const session = {
  sessionId: 's1', currentStepKey: '0-1', currentStepNum: 2, checkedSteps: [], checkedIngredients: [], startedAt: '2026-12-08T10:00:00Z',
}

afterEach(() => vi.unstubAllGlobals())

describe('checkActiveCookSession', () => {
  it('reports the session the server has', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(session), { status: 200 })))
    expect(await checkActiveCookSession('r1', getToken)).toEqual({ status: 'active', session })
  })

  it('reports none only when the server answers that there is none', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('null', { status: 200 })))
    expect(await checkActiveCookSession('r1', getToken)).toEqual({ status: 'none' })
  })

  it('does not know after a 401 (token refreshing as the app wakes) or a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })))
    expect(await checkActiveCookSession('r1', getToken)).toEqual({ status: 'unknown' })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(await checkActiveCookSession('r1', getToken)).toEqual({ status: 'unknown' })
  })
})
