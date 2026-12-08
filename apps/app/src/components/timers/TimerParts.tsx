import { Check, Pause, Play, RotateCcw, Timer, X } from 'lucide-react'
import { match } from 'ts-pattern'
import type { TimerState } from '@/types'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'
import { formatSeconds } from '@/utils/format'

type TimerStateName = 'running' | 'paused' | 'done'
export function timerStateOf(timer: TimerState): TimerStateName {
  if (timer.done) return 'done'
  return timer.running ? 'running' : 'paused'
}

// How much of the time has passed, 0 to 1: the ring and the chip fill with it, so a fresh timer reads as "just
// started", not as an empty circle.
export function elapsedShare(timer: TimerState) {
  if (timer.done) return 1
  return timer.totalSeconds > 0 ? 1 - timer.remainingSeconds / timer.totalSeconds : 0
}

// The timer's main button: play or pause in a filled circle, the time gone drawn as a ring around it.
export function TimerButton({ timer, onToggle, size = 'md' }: {
  timer: TimerState
  onToggle: (id: string) => void
  size?: 'md' | 'lg'
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const state = timerStateOf(timer)
  const box = size === 'lg' ? 56 : 48
  const radius = box / 2 - 2
  const circumference = 2 * Math.PI * radius
  return (
    <button
      type="button"
      onClick={() => onToggle(timer.id)}
      disabled={state === 'done'}
      aria-label={state === 'running' ? tx.pauseTimer : tx.resumeTimer}
      className={cn('relative flex shrink-0 items-center justify-center rounded-full', size === 'lg' ? 'size-14' : 'size-12')}
    >
      <svg aria-hidden viewBox={`0 0 ${box} ${box}`} className="absolute inset-0 size-full -rotate-90">
        <circle cx={box / 2} cy={box / 2} r={radius} fill="none" strokeWidth="3" className="stroke-tint/15" />
        <circle
          cx={box / 2} cy={box / 2} r={radius} fill="none" strokeWidth="3" strokeLinecap="round"
          strokeDasharray={`${circumference * elapsedShare(timer)} ${circumference}`}
          className={cn('transition-[stroke-dasharray] duration-500 ease-linear', state === 'done' ? 'stroke-herb' : 'stroke-wine')}
        />
      </svg>
      <span
        className={cn(
          'flex items-center justify-center rounded-full',
          size === 'lg' ? 'size-11' : 'size-9',
          match(state)
            .with('running', () => 'bg-wine-fill text-on-wine')
            .with('paused', () => 'bg-tint/10 text-ink')
            .with('done', () => 'bg-herb text-bg')
            .exhaustive(),
        )}
      >
        {match(state)
          .with('running', () => <Pause aria-hidden className="size-4" fill="currentColor" />)
          .with('paused', () => <Play aria-hidden className="size-4" fill="currentColor" />)
          .with('done', () => <Check aria-hidden className="size-5" strokeWidth={3} />)
          .exhaustive()}
      </span>
    </button>
  )
}

const roundButton =
  'flex size-10 shrink-0 items-center justify-center rounded-full bg-tint/8 text-ink/70 transition-colors hover:bg-tint/15 hover:text-ink focus-visible:outline-2 focus-visible:outline-wine'

// A timer as one row: its button, the time big and what it is for, then start over and remove.
export function TimerRow({ timer, onToggle, onReset, onRemove, extra }: {
  timer: TimerState
  onToggle: (id: string) => void
  onReset: (id: string) => void
  onRemove: (id: string) => void
  extra?: React.ReactNode
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const state = timerStateOf(timer)
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <TimerButton timer={timer} onToggle={onToggle} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="flex items-baseline gap-2">
          <span className={cn('text-xl font-semibold tabular-nums', state === 'done' ? 'text-herb' : 'text-ink')}>
            {state === 'done' ? tx.timerDone : formatSeconds(timer.remainingSeconds)}
          </span>
          {state === 'paused' && <span className="text-sm text-ink/60">{tx.timerPaused}</span>}
          {extra}
        </p>
        <p dir="auto" className="line-clamp-2 text-start text-sm leading-snug text-ink/70">{timer.label}</p>
      </div>
      {state !== 'done' && (
        <button type="button" onClick={() => onReset(timer.id)} aria-label={tx.resetTimer} title={tx.resetTimer} className={roundButton}>
          <RotateCcw aria-hidden className="size-4" />
        </button>
      )}
      <button type="button" onClick={() => onRemove(timer.id)} aria-label={tx.cancelTimer} title={tx.cancelTimer} className={roundButton}>
        <X aria-hidden className="size-4" />
      </button>
    </div>
  )
}

// A step's timer inside the step card: a button to start it, then the running time in a pill that fills as time
// passes; tapping the pill pauses or resumes it.
export function StepTimerChip({ timer, minutes, onStart, onToggle }: {
  timer: TimerState | undefined
  minutes: number
  onStart: () => void
  onToggle: (id: string) => void
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  if (!timer) {
    return (
      <button
        type="button"
        onClick={onStart}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-wine/40 px-4 text-sm font-semibold text-wine transition-colors hover:bg-wine/10"
      >
        <Timer aria-hidden className="size-4" />
        {tx.startTimer(minutes)}
      </button>
    )
  }
  const state = timerStateOf(timer)
  return (
    <button
      type="button"
      onClick={() => onToggle(timer.id)}
      disabled={state === 'done'}
      aria-label={match(state).with('running', () => tx.pauseTimer).with('paused', () => tx.resumeTimer).with('done', () => tx.timerDone).exhaustive()}
      className={cn(
        'relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-full ps-3 pe-4 text-sm font-semibold tabular-nums',
        match(state)
          .with('running', () => 'bg-wine/12 text-wine')
          .with('paused', () => 'bg-tint/8 text-ink/80')
          .with('done', () => 'bg-herb/15 text-herb')
          .exhaustive(),
      )}
    >
      <span
        aria-hidden
        className={cn('absolute inset-y-0 start-0 transition-[width] duration-500 ease-linear', state === 'done' ? 'bg-herb/15' : 'bg-wine/15')}
        style={{ width: `${elapsedShare(timer) * 100}%` }}
      />
      <span className="relative flex items-center gap-2">
        {match(state)
          .with('running', () => <Pause aria-hidden className="size-4" fill="currentColor" />)
          .with('paused', () => <Play aria-hidden className="size-4" fill="currentColor" />)
          .with('done', () => <Check aria-hidden className="size-4" strokeWidth={3} />)
          .exhaustive()}
        {state === 'done' ? tx.timerDone : formatSeconds(timer.remainingSeconds)}
      </span>
    </button>
  )
}
