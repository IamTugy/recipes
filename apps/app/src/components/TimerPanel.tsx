import { alarm } from '@/lib/haptics'
import { useTimerAlarms } from '@/hooks/useTimerAlarms'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TimerState } from '../types'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { TimerRow } from './timers/TimerParts'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'
import { usePublishedHeight } from '../hooks/usePublishedHeight'

interface TimerPanelProps {
  timers: TimerState[]
  hiddenTimerId: string | null
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onReset: (id: string) => void
}

function playDoneSound() {
  try {
    const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioContextClass()
    const notes = [523, 659, 784, 1047] // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      const start = ctx.currentTime + i * 0.15
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.3, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4)
      osc.start(start)
      osc.stop(start + 0.4)
    })
  } catch { /* AudioContext unavailable */ }
}

export default function TimerPanel({ timers, hiddenTimerId, onToggle, onRemove, onReset }: TimerPanelProps) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const [mobileIdx, setMobileIdx] = useState(0)
  const panel = usePublishedHeight({ variable: '--timer-panel-height' })
  useTimerAlarms({ timers, title: tx.timerDone2 })
  const prevDoneIds = useRef<Set<string>>(new Set(timers.filter(t => t.done).map(t => t.id)))

  // Play sound (and notify, if the tab is backgrounded) when a timer newly
  // completes - watches the FULL `timers` prop (not `visible` below), so a
  // timer belonging to the recipe currently being cooked (hidden from this
  // panel's own rendering, since CookDock already shows it) still chimes.
  useEffect(() => {
    timers.forEach(t => {
      if (t.done && !prevDoneIds.current.has(t.id)) {
        playDoneSound()
        alarm()
        if (
          document.hidden &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          new Notification(tx.timerDone2, { body: t.label })
        }
      }
    })
    prevDoneIds.current = new Set(timers.filter(t => t.done).map(t => t.id))
  }, [timers, lang, tx])

  // What this panel actually renders - excludes the one timer CookDock is
  // already displaying elsewhere, so the two never show the same timer
  // twice.
  const visible = timers.filter(t => t.id !== hiddenTimerId)

  // Sort: running (soonest end first), then paused (soonest first), then done
  const sorted = useMemo(() => [...visible].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    if (a.running !== b.running) return a.running ? -1 : 1
    return a.remainingSeconds - b.remainingSeconds
  }), [visible])

  if (visible.length === 0) return null

  const safeIdx = Math.min(mobileIdx, sorted.length - 1)
  const mobileTimer = sorted[safeIdx]

  return (
    // Above the tab bar (z-40), under sheets, menus and dialogs (z-50): it used to cover their last rows. Its own room
    // for the navigation bar only when nothing under it (the tab bar, the cooking bar) already keeps that room.
    <div ref={panel} className="print:hidden fixed inset-x-0 bottom-0 z-45" style={{ bottom: 'calc(var(--cook-dock-bar-height, 0px) + var(--tab-bar-height, 0px))' }}>
      <div className="border-t border-tint/8 bg-card/98 shadow-lg backdrop-blur-xl">
        {/* Phone: the most urgent timer, the others a swipe of the arrows away. */}
        <div className="flex min-h-18 items-center gap-2 px-4 py-2 sm:hidden">
          {sorted.length > 1 && (
            <button type="button"
              onClick={() => setMobileIdx(i => (i - 1 + sorted.length) % sorted.length)}
              aria-label={tx.previousTimer}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-tint/8"
            >
              <ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" />
            </button>
          )}
          <TimerRow
            timer={mobileTimer}
            onToggle={onToggle}
            onReset={onReset}
            onRemove={onRemove}
            extra={sorted.length > 1 && <span className="text-xs text-ink/50 tabular-nums">{safeIdx + 1}/{sorted.length}</span>}
          />
          {sorted.length > 1 && (
            <button type="button"
              onClick={() => setMobileIdx(i => (i + 1) % sorted.length)}
              aria-label={tx.nextTimer}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-tint/8"
            >
              <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </button>
          )}
        </div>

        {/* Tablet and desktop: every timer side by side. */}
        <div className="mx-auto hidden max-w-6xl gap-3 overflow-x-auto px-6 py-2 sm:flex">
          {sorted.map(timer => (
            <div key={timer.id} className="flex w-80 shrink-0 rounded-2xl bg-tint/4 px-3 py-2">
              <TimerRow timer={timer} onToggle={onToggle} onReset={onReset} onRemove={onRemove} />
            </div>
          ))}
        </div>

        <div aria-hidden style={{ height: 'max(0px, env(safe-area-inset-bottom, 0px) - var(--tab-bar-height, 0px) - var(--cook-dock-bar-height, 0px))' }} />
      </div>
    </div>
  )
}
