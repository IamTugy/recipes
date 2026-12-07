import { useSyncExternalStore } from 'react'
import { isDeepEqual } from 'remeda'
import { classifyDevice, type Device } from '@/lib/device'

const SERVER_DEVICE: Device = { kind: 'desktop', roomy: true }
let current: Device = SERVER_DEVICE

// The device the root element is styled for (docs/DESIGN.md §5), for the few places where behaviour differs, such as
// opening a sheet on touch and a popover with a pointer. Layout differences belong in phone:/tablet:/roomy: styles.
export function useDevice(): Device {
  return useSyncExternalStore(subscribe, snapshot, () => SERVER_DEVICE)
}

// The same object until the device actually changes, so a resize that keeps the layout doesn't re-render.
function snapshot() {
  const next = classifyDevice({ width: window.innerWidth, touch: window.matchMedia('(pointer: coarse)').matches })
  if (!isDeepEqual(next, current)) current = next
  return current
}

function subscribe(onChange: () => void) {
  const touch = window.matchMedia('(pointer: coarse)')
  window.addEventListener('resize', onChange)
  touch.addEventListener('change', onChange)
  return () => {
    window.removeEventListener('resize', onChange)
    touch.removeEventListener('change', onChange)
  }
}
