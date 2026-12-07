import { describe, expect, it, vi } from 'vitest'
import { routeApiRequests } from './apiOrigin'

describe('routeApiRequests', () => {
  it('sends /api/ requests to the website and leaves the rest alone', async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response("{}"))
    const win = { fetch } as Pick<Window, 'fetch'>
    routeApiRequests({ win, origin: 'https://recipes.example' })

    await win.fetch('/api/recipes', { method: 'GET' })
    await win.fetch('/assets/logo.png')
    await win.fetch('https://other.example/api/x')

    expect(fetch.mock.calls.map(([input]) => input)).toEqual([
      'https://recipes.example/api/recipes',
      '/assets/logo.png',
      'https://other.example/api/x',
    ])
  })

  it('does nothing on the website, where the origin is empty', () => {
    const fetch = vi.fn()
    const win = { fetch } as unknown as Pick<Window, 'fetch'>
    routeApiRequests({ win, origin: '' })
    expect(win.fetch).toBe(fetch)
  })
})
