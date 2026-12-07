import { vi } from 'vitest'

// Pretends to be a device: a window width and whether the main pointer is a finger. useDevice reads both.
export function setViewport({ width, touch }: { width: number; touch: boolean }) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)' ? touch : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}
