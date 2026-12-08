import { expect, test, type Page } from '@playwright/test'
import { emulateSystemBars, findCollisions } from './systemBars'
import { lobbyRoom, cookingRoom } from './fixtures'

// Nothing may sit under the status bar or the navigation bar: every screen, sheet and overlay, in both languages.
// Each case opens one place in a phone with both bars drawn over the app and lists what they would cover.

type Case = { name: string; path: string; open?: (page: Page) => Promise<void> }

const screens: Case[] = [
  '/', '/my-recipes', '/my-recipes?tab=submissions', '/my-recipes?tab=jobs', '/shopping', '/me', '/meal-plan',
  '/collections', '/cook-history', '/following', '/people', '/leaderboard', '/feature-requests', '/recipes/new',
  '/recipes/new/blank', '/recipes/import', '/recipes/generate', '/recipes/shakshuka', '/recipes/shakshuka/edit',
  '/chef/user_dana', '/no-such-page',
].map(path => ({ name: path, path }))

const button = (page: Page, name: RegExp) => page.getByRole('button', { name }).first()

const overlays: Case[] = [
  { name: 'add sheet', path: '/', open: page => button(page, /new recipe|מתכון חדש/i).click() },
  { name: 'notifications', path: '/', open: page => button(page, /notifications|התראות/i).click() },
  { name: 'join a cook-together', path: '/', open: page => button(page, /cook together|בישול משותף/i).click() },
  {
    name: 'cook-together lobby',
    path: '/',
    open: async page => {
      await page.route('**/api/cook-together/current', route => route.fulfill({ json: lobbyRoom }))
      await page.reload()
      await button(page, /cook together|בישול משותף/i).click()
    },
  },
  {
    name: 'cook-together cooking',
    path: '/',
    open: async page => {
      await page.route('**/api/cook-together/current', route => route.fulfill({ json: cookingRoom }))
      await page.reload()
      await button(page, /cook together|בישול משותף/i).click()
    },
  },
  { name: 'recipe actions', path: '/recipes/shakshuka', open: page => button(page, /more actions|עוד פעולות/i).click() },
  { name: 'filters', path: '/', open: page => button(page, /^(filters|סינון)/i).click() },
  {
    name: 'sign-in sheet for a guest',
    path: '/recipes/shakshuka?previewSignedOut=1',
    open: async page => {
      await page.getByRole('button', { name: /continue without|בלי חשבון|ללא חשבון/i }).first().click()
      await page.goto('/recipes/shakshuka')
      await button(page, /notifications|התראות/i).click()
    },
  },
  { name: 'cooking', path: '/recipes/shakshuka', open: page => button(page, /^(start cooking|התחילו לבשל)$/i).click() },
  {
    name: 'running timer',
    path: '/recipes/shakshuka',
    open: async page => {
      await page.evaluate(() => localStorage.setItem('recipe-timers', JSON.stringify([{
        id: 'timer-1', label: 'Simmer', totalSeconds: 600, remainingSeconds: 600, running: true, done: false,
        recipeId: 'shakshuka', stepIndex: 1, endsAt: Date.now() + 600_000,
      }])))
      await page.reload()
    },
  },
]

for (const lang of ['he', 'en'] as const) {
  test.describe(`system bars, ${lang}`, () => {
    for (const { name, path, open } of [...screens, ...overlays]) {
      test(name, async ({ page }) => {
        await emulateSystemBars(page)
        await page.addInitScript(language => localStorage.setItem('lang', language), lang)
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        if (open) {
          await open(page)
          await page.waitForTimeout(400)
        }
        expect(await findCollisions(page)).toEqual([])
      })
    }
  })
}
