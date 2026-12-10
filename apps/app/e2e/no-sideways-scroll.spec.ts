import { expect, test, type Page } from '@playwright/test'

// No screen is wider than the phone: the page never scrolls sideways. Each case opens a main screen at the narrowest
// and the most common Android widths, in both languages, and lists what reaches past the edges of the screen.

type Case = { name: string; path: string; open?: (page: Page) => Promise<void> }

const screens: Case[] = [
  '/', '/my-recipes', '/my-recipes?tab=submissions', '/shopping', '/me', '/recipes/shakshuka',
].map(path => ({ name: path, path }))

const cookMode: Case = {
  name: 'cook mode',
  path: '/recipes/shakshuka',
  open: page => page.getByRole('button', { name: /^(start cooking|התחילו לבשל)$/i }).first().click(),
}

// How far the document reaches past the screen, and the outermost elements that stick out on either side (their
// children are left out, so each culprit shows once). Content inside a scrolling or clipping box doesn't count, nor do
// visually hidden 1px helpers (base-ui's hidden form inputs). The page-wide `overflow-x: clip` on <html> is a backstop
// and is deliberately not counted as clipping: it would hide the very overflow this test is for.
async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const clipped = (element: Element) => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const { overflowX } = getComputedStyle(parent)
        if (overflowX !== 'visible') return true
      }
      return false
    }
    const wide: string[] = []
    for (const element of document.body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect()
      if (box.width <= 1 || box.height <= 1) continue
      if (box.right <= width + 0.5 && box.left >= -0.5) continue
      if (clipped(element)) continue
      const parent = element.parentElement?.getBoundingClientRect()
      if (parent && (parent.right > width + 0.5 || parent.left < -0.5)) continue
      const label = element.getAttribute('aria-label') ?? element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 30) ?? ''
      wide.push(`<${element.tagName.toLowerCase()} class="${element.getAttribute('class')?.slice(0, 60) ?? ''}"> "${label}" ${Math.round(box.left)}..${Math.round(box.right)}`)
    }
    return { scrollWidth: document.documentElement.scrollWidth, width, wide }
  })
}

for (const width of [360, 412]) {
  for (const lang of ['he', 'en'] as const) {
    test.describe(`no sideways scroll, ${width}px, ${lang}`, () => {
      test.use({ viewport: { width, height: 800 } })
      for (const { name, path, open } of [...screens, cookMode]) {
        test(name, async ({ page }) => {
          await page.addInitScript(language => localStorage.setItem('lang', language), lang)
          await page.goto(path)
          await page.waitForLoadState('networkidle')
          if (open) {
            await open(page)
            await page.waitForTimeout(400)
          }
          const { scrollWidth, wide } = await sidewaysOverflow(page)
          expect(wide).toEqual([])
          expect(scrollWidth).toBeLessThanOrEqual(width)
        })
      }

      // The app bar and the tab bar stay pinned to the screen: scrolling the list up and down, or a swipe that drifts
      // sideways, never moves either one.
      test('bars stay put while scrolling', async ({ page }) => {
        await page.addInitScript(language => localStorage.setItem('lang', language), lang)
        await page.goto('/my-recipes')
        await page.waitForLoadState('networkidle')
        const bars = () => page.evaluate(() => {
          const box = (selector: string) => {
            const element = document.querySelector(selector)
            if (!element) return null
            const { left, right, top, bottom } = element.getBoundingClientRect()
            return { left, right, top, bottom }
          }
          return { header: box('header.fixed'), tabBar: box('nav.fixed.bottom-0'), scrollX: window.scrollX }
        })
        const start = await bars()
        expect(start.tabBar).toEqual({ left: 0, right: width, top: expect.any(Number), bottom: 800 })
        expect(start.header).toMatchObject({ left: 0, right: width })
        for (const [x, y] of [[0, 600], [80, 0], [0, 99_999], [-80, -300]]) {
          await page.mouse.move(width / 2, 400)
          await page.mouse.wheel(x, y)
          await page.waitForTimeout(150)
          expect(await bars()).toEqual({ ...start, scrollX: 0 })
        }
        // A fixed bar is pinned to the screen only when no ancestor makes itself the containing block.
        const pinnedToScreen = await page.evaluate(() => [...document.querySelectorAll('header.fixed, nav.fixed.bottom-0')].every(bar => {
          for (let parent = bar.parentElement; parent; parent = parent.parentElement) {
            const style = getComputedStyle(parent)
            if (style.transform !== 'none' || style.filter !== 'none' || style.perspective !== 'none' || /paint|layout|strict|content/.test(style.contain)) return false
          }
          return true
        }))
        expect(pinnedToScreen).toBe(true)
      })
    })
  }
}
