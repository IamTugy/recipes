import { expect, test, type Page } from '@playwright/test'
import { emulateSystemBars } from './systemBars'

// What floats over a screen (Start cooking, the running timers bar, the tab bar) never hides the screen's own
// content: scrolled to the end, the last thing on the page ends above all of them.

const timer = (state: { running: boolean; remainingSeconds: number }) => ({
  id: 'timer-1', label: 'Step 2: Simmer the sauce until it thickens and the peppers are soft', totalSeconds: 600,
  done: false, recipeId: 'shakshuka', stepIndex: 1, endsAt: state.running ? Date.now() + state.remainingSeconds * 1000 : undefined,
  ...state,
})

// The lowest bottom edge of anything readable in the page's own flow, and the highest top edge of the fixed layers
// over the bottom of the screen, once scrolled all the way down.
async function lastContentAndFloatTop(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(100)
  return page.evaluate(() => {
    const fixedAncestor = (element: Element) => {
      for (let e: Element | null = element; e; e = e.parentElement) {
        if (getComputedStyle(e).position === 'fixed') return e
      }
      return null
    }
    let contentBottom = 0
    let floatTop = window.innerHeight
    for (const element of document.querySelectorAll('body *')) {
      const box = element.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      const style = getComputedStyle(element)
      if (style.visibility === 'hidden' || style.display === 'none') continue
      const fixed = fixedAncestor(element)
      if (fixed) {
        if (fixed === element && box.bottom >= window.innerHeight - 1 && box.top > window.innerHeight / 2) floatTop = Math.min(floatTop, box.top)
        else if (fixed === element && style.position === 'fixed' && box.top > window.innerHeight / 2 && box.height < 120) floatTop = Math.min(floatTop, box.top)
        continue
      }
      const readable = [...element.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim() !== '') || element.matches('button, a, input, svg')
      if (readable && box.top < window.innerHeight) contentBottom = Math.max(contentBottom, box.bottom)
    }
    return { contentBottom, floatTop }
  })
}

const cases = [
  { name: 'Start cooking', setup: async () => {} },
  { name: 'a running timer', setup: async (page: Page) => {
    await page.evaluate(t => localStorage.setItem('recipe-timers', JSON.stringify([t])), timer({ running: true, remainingSeconds: 420 }))
    await page.reload()
  } },
]

for (const { name, setup } of cases) {
  test(`${name} never covers the end of the recipe`, async ({ page }) => {
    await emulateSystemBars(page)
    await page.addInitScript(() => localStorage.setItem('lang', 'en'))
    await page.goto('/recipes/shakshuka')
    await setup(page)
    await expect(page.getByRole('button', { name: /^start cooking$/i })).toBeVisible()
    const { contentBottom, floatTop } = await lastContentAndFloatTop(page)
    expect(contentBottom).toBeLessThanOrEqual(floatTop)
  })
}

test('the timer bar shows the whole time, the step and big controls', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
  await page.goto('/recipes/shakshuka')
  await page.evaluate(t => localStorage.setItem('recipe-timers', JSON.stringify([t])), timer({ running: false, remainingSeconds: 420 }))
  await page.reload()
  await expect(page.getByText('7:00').first()).toBeVisible()
  await expect(page.getByText('paused', { exact: true }).first()).toBeVisible()
  for (const name of [/resume timer/i, /reset timer/i, /cancel timer/i]) {
    const box = await page.getByRole('button', { name }).last().boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(40)
  }
})
