import type { Page } from '@playwright/test'

// A phone drawn edge to edge: the status bar over the top of the app and the 3-button navigation bar under it, the
// tallest each gets on Android. Chromium's safe-area override fills env(safe-area-inset-*) as the WebView does.
export const insets = { top: 48, bottom: 48 }

export async function emulateSystemBars(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: insets.top, bottom: insets.bottom } })
}

export type Collision = { bar: 'status bar' | 'navigation bar'; what: string }

// Everything a person reads or taps (text, buttons, links, fields, icons) that the status bar or the navigation bar
// would draw over. Content inside a scrolling area only counts where it can rest: at the very top of the page before
// any scroll, and at its end once scrolled all the way down. What sits in a fixed layer (an app bar, a sheet, a bar)
// never moves, so it counts everywhere.
export async function findCollisions(page: Page): Promise<Collision[]> {
  const atTop = await collect({ page, moment: 'top' })
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    for (const element of document.querySelectorAll<HTMLElement>('*')) {
      const { overflowY } = getComputedStyle(element)
      if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) {
        element.scrollTop = element.scrollHeight
      }
    }
  })
  await page.waitForTimeout(50)
  const atEnd = await collect({ page, moment: 'end' })
  await page.evaluate(() => window.scrollTo(0, 0))
  const seen = new Set<string>()
  return [...atTop, ...atEnd].filter(({ bar, what }) => {
    const key = `${bar}|${what}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function collect({ page, moment }: { page: Page; moment: 'top' | 'end' }): Promise<Collision[]> {
  return page.evaluate(({ top, bottom, moment }) => {
    const height = window.innerHeight
    const width = window.innerWidth
    type Box = { top: number; bottom: number; left: number; right: number }

    const visible = (element: Element) => {
      const style = getComputedStyle(element)
      return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05
    }

    // The part of a box its scrolling and clipping ancestors leave on screen; null when none is.
    const onScreen = ({ element, box }: { element: Element; box: Box }): Box | null => {
      let clip: Box = { top: Math.max(box.top, 0), bottom: Math.min(box.bottom, height), left: Math.max(box.left, 0), right: Math.min(box.right, width) }
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        if (!visible(parent)) return null
        const style = getComputedStyle(parent)
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
          const r = parent.getBoundingClientRect()
          clip = { top: Math.max(clip.top, r.top), bottom: Math.min(clip.bottom, r.bottom), left: Math.max(clip.left, r.left), right: Math.min(clip.right, r.right) }
        }
        if (style.position === 'fixed') break
      }
      return clip.bottom - clip.top > 1 && clip.right - clip.left > 1 ? clip : null
    }

    const inFixedLayer = (element: Element) => {
      for (let node: Element | null = element; node; node = node.parentElement) {
        const { position } = getComputedStyle(node)
        if (position === 'fixed' || position === 'sticky') return true
      }
      return false
    }

    // Whatever is drawn at a point: an element under a fixed bar or a sheet is covered, not colliding.
    const isTopmost = ({ element, box }: { element: Element; box: Box }) => {
      const x = (box.left + box.right) / 2
      const y = (box.top + box.bottom) / 2
      const hit = document.elementFromPoint(x, y)
      return !hit || hit === element || element.contains(hit) || hit.contains(element)
    }

    const describe = (element: Element) => {
      const label = element.getAttribute('aria-label') ?? element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ?? ''
      return `<${element.tagName.toLowerCase()}> "${label}"`
    }

    const targets = new Set<Element>()
    for (const element of document.body.querySelectorAll('button, a, input, textarea, select, [role="button"], svg, img, h1, h2, h3, h4, p, label, span, li')) {
      const ownText = [...element.childNodes].some(node => node.nodeType === 3 /* a text node */ && node.textContent?.trim())
      const control = element.matches('button, a, input, textarea, select, [role="button"], svg, img')
      if ((ownText || control) && !element.closest('[aria-hidden="true"], [data-system-bar-ok]') && visible(element)) targets.add(element)
    }

    const found: { bar: 'status bar' | 'navigation bar'; what: string }[] = []
    for (const element of targets) {
      const fixed = inFixedLayer(element)
      if (!fixed && moment === 'end' && element.getBoundingClientRect().top < height / 2) continue
      const box = onScreen({ element, box: element.getBoundingClientRect() })
      if (!box || !isTopmost({ element, box })) continue
      if (box.top < top - 0.5 && (fixed || moment === 'top')) found.push({ bar: 'status bar', what: describe(element) })
      if (box.bottom > height - bottom + 0.5 && (fixed || moment === 'end')) found.push({ bar: 'navigation bar', what: describe(element) })
    }
    return found
  }, { ...insets, moment })
}
