import { ChefHat, ChevronUp, Pause, Play } from 'lucide-react'
import type { TimerState } from '@/types'
import { t } from '@/i18n'
import { resizedImage } from '@/lib/image'
import { cn } from '@/lib/utils'
import { formatDockDuration } from '@/utils/format'

// Cooking, shrunk out of the way while the cook looks at something else, as a video player shrinks: the recipe's
// photo and name, where the cooking is, and the one control that matters right now (the running timer, else pause).
// Tapping anywhere else brings full-screen cooking back.
export function CookMiniPlayer({
  lang, recipeTitle, recipeImage, stepLabel, detail, progress, elapsedSeconds, timer, cookingPaused,
  onToggleTimer, onTogglePause, onOpen,
}: {
  lang: 'he' | 'en'
  recipeTitle: string
  recipeImage: string | undefined
  stepLabel: string
  detail: string
  progress: number
  elapsedSeconds: number
  timer: TimerState | null
  cookingPaused: boolean
  onToggleTimer: () => void
  onTogglePause: () => void
  onOpen: () => void
}) {
  const tx = t[lang]
  const timerShare = timer && timer.totalSeconds > 0 ? 1 - timer.remainingSeconds / timer.totalSeconds : 0
  const ring = 2 * Math.PI * 20
  return (
    <div className="relative flex h-18 items-center gap-3 overflow-hidden ps-2 pe-1">
      <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-tint/10">
        <div className="h-full bg-saffron transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <button type="button" onClick={onOpen} aria-label={tx.openCooking} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        {recipeImage ? (
          <img src={resizedImage(recipeImage, 320)} alt="" className="size-13 shrink-0 rounded-xl object-cover" />
        ) : (
          <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-wine/15 text-wine">
            <ChefHat className="size-6" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-semibold text-ink">{recipeTitle}</span>
          <span className="flex min-w-0 items-baseline gap-2 text-sm text-ink/70">
            <span className="shrink-0">{stepLabel}</span>
            <span aria-hidden className="shrink-0 text-ink/40">·</span>
            <span className="truncate">{detail}</span>
          </span>
          <span className="text-xs text-ink/55 tabular-nums">
            {cookingPaused ? tx.cookingPausedShort : formatDockDuration(elapsedSeconds)}
          </span>
        </span>
      </button>

      {timer ? (
        <button
          type="button"
          onClick={onToggleTimer}
          aria-label={timer.running ? tx.pauseTimer : tx.resumeTimer}
          className="relative flex size-12 shrink-0 items-center justify-center"
        >
          <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90">
            <circle cx="24" cy="24" r="20" fill="none" strokeWidth="3" className="stroke-tint/15" />
            <circle
              cx="24" cy="24" r="20" fill="none" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={`${ring * timerShare} ${ring}`}
              className={cn('transition-[stroke-dasharray] duration-500', timer.done ? 'stroke-herb' : 'stroke-saffron')}
            />
          </svg>
          <span className="text-xs font-semibold tabular-nums text-ink">{formatDockDuration(timer.remainingSeconds)}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onTogglePause}
          aria-label={cookingPaused ? tx.continueCooking : tx.pauseCooking}
          className="flex size-12 shrink-0 items-center justify-center rounded-full text-ink hover:bg-tint/8"
        >
          {cookingPaused
            ? <Play aria-hidden className="size-5" fill="currentColor" />
            : <Pause aria-hidden className="size-5" fill="currentColor" />}
        </button>
      )}
      <button
        type="button"
        onClick={onOpen}
        aria-label={tx.openCooking}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70 hover:bg-tint/8"
      >
        <ChevronUp aria-hidden className="size-5" />
      </button>
    </div>
  )
}
