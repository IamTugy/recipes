import { alarm } from '@/lib/haptics'
import { useTimerAlarms } from '@/hooks/useTimerAlarms'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TimerState } from '../types'
import { formatSeconds } from '../utils/format'
import { useLanguage } from '../hooks/useLanguage'
import { t } from "../i18n";
import { usePublishedHeight } from '../hooks/usePublishedHeight'

interface TimerPanelProps {
  timers: TimerState[]
  hiddenTimerId: string | null
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onReset: (id: string) => void
}

function MiniRing({ timer, size = 36 }: { timer: TimerState; size?: number }) {
  const r = size / 2 - 4
  const circ = 2 * Math.PI * r
  const pct = timer.remainingSeconds / timer.totalSeconds
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgb(var(--tint)/0.1)" strokeWidth="3" />
      <circle
        cx={size/2} cy={size/2} r={r} fill="none"
        stroke={timer.done ? 'rgb(var(--herb))' : timer.running ? 'rgb(var(--wine))' : 'rgb(var(--ink)/0.3)'}
        strokeWidth="3"
        strokeDasharray={`${circ * pct} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size/2} ${size/2})`}
        style={{ transition: 'stroke-dasharray 0.5s linear' }}
      />
    </svg>
  )
}

function TimerControls({ timer, onToggle, onReset, onRemove, tx }: {
  timer: TimerState
  onToggle: (id: string) => void
  onReset: (id: string) => void
  onRemove: (id: string) => void
  tx: typeof t['en']
}) {
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      {!timer.done && (
        <button type="button"
          onClick={() => onToggle(timer.id)}
          aria-label={timer.running ? tx.pauseTimer : tx.resumeTimer}
          title={timer.running ? tx.pauseTimer : tx.resumeTimer}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-ink/60 hover:text-ink hover:bg-tint/6 transition-colors"
        >
          {timer.running
            ? <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
            : <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          }
        </button>
      )}
      <button type="button" onClick={() => onReset(timer.id)}
        aria-label={tx.resetTimer}
        title={tx.resetTimer}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-ink/30 hover:text-ink/60 hover:bg-tint/6 transition-colors">
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
      </button>
      <button type="button" onClick={() => onRemove(timer.id)}
        aria-label={tx.cancelTimer}
        title={tx.cancelTimer}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-ink/30 hover:text-red-400 hover:bg-tint/6 transition-colors">
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
  )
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

  // Progress bar uses the most urgent running timer
  const progressTimer = sorted.find(t => t.running && !t.done) ?? sorted[0]

  return (
    // Above the tab bar (z-40), under sheets, menus and dialogs (z-50): it used to cover their last rows.
    <div ref={panel} className="print:hidden fixed bottom-0 left-0 right-0 z-45" style={{ bottom: 'calc(var(--cook-dock-bar-height, 0px) + var(--tab-bar-height, 0px))' }}>
      {/* Progress bar */}
      <div className="h-0.5 bg-tint/6 relative">
        <div
          className="absolute left-0 top-0 h-full transition-all duration-500"
          style={{
            width: `${progressTimer.done ? 100 : (progressTimer.remainingSeconds / progressTimer.totalSeconds) * 100}%`,
            background: progressTimer.done ? 'rgb(var(--herb))' : 'rgb(var(--wine))',
          }}
        />
      </div>

      <div className="bg-card/98 backdrop-blur-xl border-t border-tint/6">

        {/* ── Desktop: show all timers side by side ── */}
        <div className="hidden sm:block">
          <div className="max-w-6xl mx-auto px-6 py-2">
            <div className="flex items-center gap-4 overflow-x-auto">
              {sorted.map(timer => (
                <div key={timer.id} className="flex items-center gap-2.5 shrink-0 bg-tint/3 border border-tint/[0.07] rounded-xl px-3 py-1.5 min-w-[200px]">
                  <MiniRing timer={timer} size={32} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold leading-none ${timer.done ? 'text-herb' : 'text-ink'}`}>
                      {timer.done ? tx.timerDone : formatSeconds(timer.remainingSeconds)}
                    </p>
                    <p className="text-[11px] text-ink/40 mt-0.5 max-w-xs">{timer.label}</p>
                  </div>
                  <TimerControls timer={timer} onToggle={onToggle} onReset={onReset} onRemove={onRemove} tx={tx} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Mobile: single timer with swipe arrows ── */}
        <div className="sm:hidden">
          <div className="px-4 min-h-16 py-2 flex items-center gap-3">
            {/* Prev arrow */}
            {sorted.length > 1 && (
              <button type="button"
                onClick={() => setMobileIdx(i => (i - 1 + sorted.length) % sorted.length)}
                aria-label={tx.previousTimer}
                title={tx.previousTimer}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-ink/30 hover:text-ink/60 hover:bg-tint/6 transition-colors shrink-0"
              >
                <svg className={`w-4 h-4 ${lang === 'he' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
              </button>
            )}

            <MiniRing timer={mobileTimer} />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className={`text-base font-semibold leading-none ${mobileTimer.done ? 'text-herb' : 'text-ink'}`}>
                  {mobileTimer.done ? tx.timerDone : formatSeconds(mobileTimer.remainingSeconds)}
                </p>
                {sorted.length > 1 && (
                  <span className="text-[10px] text-ink/30">{safeIdx + 1}/{sorted.length}</span>
                )}
              </div>
              <p className="text-xs text-ink/40 mt-0.5 line-clamp-2">{mobileTimer.label}</p>
            </div>

            <TimerControls timer={mobileTimer} onToggle={onToggle} onReset={onReset} onRemove={onRemove} tx={tx} />

            {/* Next arrow */}
            {sorted.length > 1 && (
              <button type="button"
                onClick={() => setMobileIdx(i => (i + 1) % sorted.length)}
                aria-label={tx.nextTimer}
                title={tx.nextTimer}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-ink/30 hover:text-ink/60 hover:bg-tint/6 transition-colors shrink-0"
              >
                <svg className={`w-4 h-4 ${lang === 'he' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/></svg>
              </button>
            )}
          </div>
        </div>

        <div className="h-safe-bottom" style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />
      </div>
    </div>
  )
}
