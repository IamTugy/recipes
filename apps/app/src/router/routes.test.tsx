import { createMemoryHistory } from '@tanstack/react-router'
import { describe, expect, test } from 'vitest'
import { createAppRouter } from './routes'

async function open(path: string) {
  const router = createAppRouter({ history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()
  return router.state
}

describe('routes', () => {
  test('old Submissions and Jobs links land on their My Recipes tab', async () => {
    expect((await open('/submissions')).location.href).toBe('/my-recipes?tab=submissions')
    expect((await open('/jobs')).location.href).toBe('/my-recipes?tab=jobs')
  })

  test('a recipe link keeps its id and pinned revision', async () => {
    const { matches } = await open('/recipes/abc?rev=r1')
    expect(matches.at(-1)).toMatchObject({ routeId: '/shell/recipes/$id', params: { id: 'abc' }, search: { rev: 'r1' } })
  })

  test('home keeps keys it does not own, so a share link survives until the shell reads it', async () => {
    const { matches } = await open('/?q=soup&fav=1&share=%2Frecipes%2Fabc')
    expect(matches.at(-1)?.search).toEqual({ q: 'soup', fav: '1', share: '/recipes/abc' })
  })

  test('a bad tab or flag in a hand-edited link is ignored, not an error', async () => {
    expect((await open('/my-recipes?tab=nope')).matches.at(-1)).toMatchObject({ search: { tab: undefined }, status: 'success' })
    expect((await open('/recipes/abc/edit?applySuggestions=yes')).matches.at(-1)).toMatchObject({ status: 'success' })
  })

  test('an unknown address matches no screen, so the not-found screen shows', async () => {
    expect((await open('/no/such/page')).matches.map(match => match.routeId)).toEqual(['__root__'])
  })
})
