import { match, P } from 'ts-pattern'

// The three places the cookbook is used (docs/DESIGN.md §5). The root element carries them as data attributes, and
// the `phone:` / `tablet:` / `roomy:` variants in index.css read those, so one component styles all three.
export type DeviceKind = 'phone' | 'tablet' | 'desktop'
export type Device = { kind: DeviceKind; roomy: boolean }

export const PHONE_MAX_WIDTH = 639
export const ROOMY_MIN_WIDTH = 1024

// Desktop is the roomy layout; a tablet in landscape is wide enough to be roomy too and stays a tablet for touch.
export function classifyDevice({ width, touch }: { width: number; touch: boolean }): Device {
  const roomy = width >= ROOMY_MIN_WIDTH
  const kind = match({ width, touch })
    .with({ width: P.number.lte(PHONE_MAX_WIDTH) }, (): DeviceKind => 'phone')
    .with({ touch: true }, (): DeviceKind => 'tablet')
    .with({ width: P.number.lt(ROOMY_MIN_WIDTH) }, (): DeviceKind => 'tablet')
    .otherwise((): DeviceKind => 'desktop') // no-smell: width ranges, the remaining case is every wider screen
  return { kind, roomy }
}

export function applyDevice({ root, device }: { root: HTMLElement; device: Device }) {
  root.dataset.device = device.kind
  root.toggleAttribute('data-roomy', device.roomy)
}

// Sets the attributes now and keeps them current as the window resizes or rotates. Returns the cleanup.
export function watchDevice({ win }: { win: Window }) {
  const touchQuery = win.matchMedia('(pointer: coarse)')
  const update = () =>
    applyDevice({
      root: win.document.documentElement,
      device: classifyDevice({ width: win.innerWidth, touch: touchQuery.matches }),
    })
  update()
  win.addEventListener('resize', update)
  touchQuery.addEventListener('change', update)
  return () => {
    win.removeEventListener('resize', update)
    touchQuery.removeEventListener('change', update)
  }
}
