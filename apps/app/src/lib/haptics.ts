// Haptics through the Vibration API (docs/DESIGN.md §5): the Android app's WebView passes it to the motor, phone
// browsers that support it do the same, and everywhere else it is a no-op. Respects reduced motion.

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function buzz({ pattern }: { pattern: number | number[] }) {
  if (reducedMotion() || typeof navigator.vibrate !== 'function') return
  navigator.vibrate(pattern)
}

/** A light tick: a tab, a check, the next step. */
export const tick = () => buzz({ pattern: 8 })

/** Something finished and needs attention: a timer ran out. */
export const alarm = () => buzz({ pattern: [180, 90, 180, 90, 320] })
