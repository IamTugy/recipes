import { useEffect, useRef, useState } from 'react'
import { useBackToClose } from '@/hooks/useBackToClose'
import { Popover } from '@base-ui/react/popover'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Lightbulb, Pause, PictureInPicture2, Play, Square, Timer as TimerIcon } from 'lucide-react'
import type { IngredientGroup, TimerState } from '../types'
import { formatDockDuration, scaleAmount } from '../utils/format'
import { heUnit, canonicalUnit, t } from '../i18n'
import { resizedImage } from '../lib/image'
import { useFocusTrap } from '../hooks/useFocusTrap'
import TranslatedText from './TranslatedText'
import LinkedIngredientName from './LinkedIngredientName'
import { ingredientsForStep } from '@/lib/stepIngredients'
import { tick } from '@/lib/haptics'

export interface CookDockFlatStep {
  groupIdx: number
  stepIdx: number
  stepNum: number
  instruction: string
  instructionHe: string
  instructionEn?: string
  tip?: string
  timerMinutes?: number
  image?: string
}

interface CookDockProps {
  lang: 'he' | 'en'
  ingredients: IngredientGroup[]
  checkedIngredients: Set<string>
  onToggleIngredient: (key: string) => void
  multiplier: number
  steps: CookDockFlatStep[]
  wizardIndex: number
  onPrev: () => void
  onAdvance: (stepKey: string) => void
  onMarkDone: (stepKey: string) => void
  onStop: () => void
  onStepEntered: (stepKey: string, stepNum: number) => void
  onExpand: () => void
  checkedSteps: Set<string>
  nearestTimer: TimerState | null
  onToggleNearestTimer: () => void
  onToggleTimer: (id: string) => void
  onRemoveTimer: (id: string) => void
  timers: TimerState[]
  getTimerForStep: (groupIdx: number, stepIdx: number) => TimerState | undefined
  onStartTimer: (label: string, minutes: number, groupIdx: number, stepIdx: number) => void
  onOpenLightbox: (url: string) => void
  onCollapsedHeightChange?: (height: number) => void
  lightboxOpen: boolean
  elapsedBaselineMs?: number
  startExpanded?: boolean
  onExpandConsumed?: () => void
  cookingPaused: boolean
  pausedAt: number | null
  totalPausedMs: number
  onPauseCooking: () => void
  onResumeCooking: () => void
  onEnterPip?: () => void
}

const SWIPE_THRESHOLD_PX = 60

// Circle progress ring: a plain SVG (no charting lib), stroke-dashoffset
// driven by `fraction` (0 = empty, 1 = full).
function TimerRing({ fraction, children, size = 56 }: { fraction: number; children: React.ReactNode; size?: number }) {
  const strokeWidth = 4
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(1, Math.max(0, fraction)))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={strokeWidth} className="stroke-tint/10" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          className="stroke-saffron transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-bold text-ink tabular-nums" style={{ fontSize: Math.round(size * 0.2) }}>
        {children}
      </div>
    </div>
  )
}

// Full-screen cook mode (CookDock expanded) covers the whole viewport at
// z-[70], so TimerPanel below it (z-[65]) - the only other place running
// timers are shown - becomes invisible the moment a second step timer
// starts while the dock is open. This button/popover lets every active
// timer stay reachable (with its step label and pause/cancel) regardless
// of which step is currently on screen.
function ActiveTimersButton({ timers, lang, tx, onToggle, onRemove }: {
  timers: TimerState[]
  lang: 'he' | 'en'
  tx: typeof t.en
  onToggle: (id: string) => void
  onRemove: (id: string) => void
}) {
  const active = timers.filter(timer => !timer.done)
  if (active.length === 0) return null
  const sorted = [...active].sort((a, b) => {
    if (a.running !== b.running) return a.running ? -1 : 1
    return a.remainingSeconds - b.remainingSeconds
  })
  return (
    <Popover.Root>
      <Popover.Trigger
        onClick={e => e.stopPropagation()}
        aria-label={tx.activeTimers}
        title={tx.activeTimers}
        className="relative w-8 h-8 flex items-center justify-center rounded-full text-ink/55 bg-transparent hover:text-wine transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="13" r="8" />
          <path strokeLinecap="round" d="M12 9v4l3 2M9 2h6" />
        </svg>
        {sorted.length > 1 && (
          <span className="absolute -top-1 -inset-e-1 min-w-[16px] h-4 px-1 rounded-full bg-wine-fill text-[10px] font-bold text-bg flex items-center justify-center">
            {sorted.length}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} className="z-75" align="end">
          <Popover.Popup
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            onClick={e => e.stopPropagation()}
            className="w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-tint/10 bg-card shadow-2xl p-2 max-h-[60vh] overflow-y-auto"
          >
            <p className="px-2 py-1 text-xs font-semibold text-ink/50">{tx.activeTimers}</p>
            <ul className="space-y-1">
              {sorted.map(timer => (
                <li key={timer.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-tint/5">
                  <span className={`text-sm font-semibold tabular-nums shrink-0 ${timer.running ? 'text-wine' : 'text-ink/50'}`}>
                    {formatDockDuration(timer.remainingSeconds)}
                  </span>
                  <span className="flex-1 min-w-0 text-sm text-ink/80 truncate">{timer.label}</span>
                  <button type="button"
                    onClick={() => onToggle(timer.id)}
                    aria-label={timer.running ? tx.pauseTimer : tx.resumeTimer}
                    className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-ink/60 hover:text-ink hover:bg-tint/8 transition-colors"
                  >
                    {timer.running
                      ? <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
                      : <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    }
                  </button>
                  <button type="button"
                    onClick={() => onRemove(timer.id)}
                    aria-label={tx.cancelTimer}
                    title={tx.cancelTimer}
                    className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-ink/30 hover:text-red-400 hover:bg-tint/8 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </li>
              ))}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

// Round 44px controls in the cooking header: big enough to hit with a floury thumb.
const dockIconButton =
  'flex size-11 items-center justify-center rounded-full text-ink/80 transition-colors hover:bg-tint/5 hover:text-wine focus-visible:outline-2 focus-visible:outline-wine'

export default function CookDock({
  lang, ingredients, checkedIngredients, onToggleIngredient, multiplier,
  steps, wizardIndex, onPrev, onAdvance, onMarkDone, onStop, onStepEntered, onExpand,
  checkedSteps, nearestTimer, onToggleNearestTimer, onToggleTimer, onRemoveTimer, timers, getTimerForStep, onStartTimer,
  onOpenLightbox, onCollapsedHeightChange, lightboxOpen, elapsedBaselineMs, startExpanded, onExpandConsumed,
  cookingPaused, pausedAt, totalPausedMs, onPauseCooking, onResumeCooking, onEnterPip,
}: CookDockProps) {
  const tx = t[lang]
  const dockRef = useRef<HTMLDivElement>(null)

  const allIngredientKeys = ingredients.flatMap((g, gi) => g.items.map((_, ii) => `${gi}-${ii}`))
  const [screen, setScreen] = useState<'checklist' | 'steps'>(() => {
    if (checkedSteps.size > 0) return 'steps'
    return allIngredientKeys.some(k => !checkedIngredients.has(k)) ? 'checklist' : 'steps'
  })

  const [expanded, setExpanded] = useState(() => !!startExpanded)
  useEffect(() => {
    if (startExpanded) onExpandConsumed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount only, matching the lazy useState initializer it replaces; startExpanded/onExpandConsumed are read once at mount, not re-evaluated on later prop changes
  }, [])
  // Back from full-screen cooking shrinks it to the bar; the cooking goes on.
  useBackToClose({ open: expanded, onClose: () => setExpanded(false) })
  function setExpandedState(next: boolean) {
    setExpanded(next)
    if (next) onExpand()
  }
  function togglePauseCooking() {
    if (cookingPaused) onResumeCooking()
    else onPauseCooking()
  }

  // The ring should disappear for a paused timer the user never interacted
  // with here (e.g. some unrelated leftover timer becoming "nearest" by
  // remaining time), but must stay visible - dimmed/paused - for the exact
  // timer the user just paused via this ring, until it resumes or a
  // different timer becomes the nearest *running* one. Tracking the last
  // timer id we saw running (rather than trusting `nearestTimer.running`
  // alone) is what makes that distinction.
  const lastRunningTimerIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (nearestTimer?.running) lastRunningTimerIdRef.current = nearestTimer.id
  }, [nearestTimer])
  const displayedTimer = nearestTimer && (nearestTimer.running || nearestTimer.id === lastRunningTimerIdRef.current)
    ? nearestTimer
    : null

  // Suspended while the photo lightbox is open on top of the dock - it has
  // its own focus trap, and without this both trap/Escape handlers would
  // fire together (Escape would close the lightbox AND collapse the dock).
  useFocusTrap(dockRef, expanded && !lightboxOpen)

  // Reports the collapsed bar's actual rendered height (0 while expanded,
  // since a fully-expanded dock has nothing else visible around it to
  // reserve space for) so App.tsx can mirror it onto a CSS custom property
  // any fixed-bottom sheet elsewhere in the app can read - see App.tsx's
  // cookDockBarHeight state.
  useEffect(() => {
    if (!onCollapsedHeightChange) return
    if (expanded) {
      onCollapsedHeightChange(0)
      return
    }
    const el = dockRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      onCollapsedHeightChange(entry.contentRect.height)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [expanded, onCollapsedHeightChange])

  // Client-side elapsed-time stopwatch - starts once, the first time the
  // real steps screen (not the unmeasured checklist) is shown. No backend
  // involved in this phase; this is purely a local Date.now() clock.
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  // Resumed sessions (Phase D) pass their real start time here so the
  // stopwatch continues from the correct offset instead of restarting at
  // 0 - a fresh (non-resumed) session gets undefined and behaves exactly
  // as before (Date.now() the first time the real steps screen is shown).
  const elapsedStartRef = useRef<number | null>(elapsedBaselineMs ?? null)
  // Baseline of totalPausedMs captured at the moment elapsedStartRef is set,
  // so pause time that already accrued before the stopwatch's start point
  // (e.g. pausing while still on the checklist screen) isn't subtracted a
  // second time and doesn't leave the clock frozen at 00:00.
  const pausedMsBaselineRef = useRef<number | null>(null)
  useEffect(() => {
    if (screen !== 'steps') return
    if (elapsedStartRef.current === null) {
      elapsedStartRef.current = Date.now()
      pausedMsBaselineRef.current = totalPausedMs
    }
    function tick() {
      const now = cookingPaused && pausedAt !== null ? pausedAt : Date.now()
      const pausedMsSinceStart = totalPausedMs - (pausedMsBaselineRef.current ?? 0)
      setElapsedSeconds(Math.floor((now - elapsedStartRef.current! - pausedMsSinceStart) / 1000))
    }
    tick()
    if (cookingPaused) return
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [screen, cookingPaused, pausedAt, totalPausedMs])

  // Swipe up/down toggles expand/collapse. Plain touch-event tracking,
  // same style as Sidebar.tsx's existing drag-to-close handlers - no
  // gesture library, no live-transform-during-drag (the CSS height
  // transition on the dock's own className handles the visual animation).
  const dragState = useRef<{ startY: number; dragging: boolean }>({ startY: 0, dragging: false })
  function handleTouchStart(e: React.TouchEvent) {
    const touch = e.touches[0]
    if (!touch) return
    dragState.current = { startY: touch.clientY, dragging: true }
  }
  function handleTouchEnd(e: React.TouchEvent) {
    if (!dragState.current.dragging) return
    dragState.current.dragging = false
    const touch = e.changedTouches[0]
    if (!touch) return
    const delta = touch.clientY - dragState.current.startY
    if (delta <= -SWIPE_THRESHOLD_PX) setExpandedState(true)
    else if (delta >= SWIPE_THRESHOLD_PX) setExpandedState(false)
  }

  // Keyboard nav, body-scroll lock, and focus trap only apply while
  // expanded (the modal-like 90dvh sheet) - the collapsed bar is a normal
  // docked element, not modal, so the page scrolls normally behind it.
  useEffect(() => {
    if (!expanded) return
    function handleKey(e: KeyboardEvent) {
      // The lightbox has its own Escape handler while it's open on top of
      // the dock - let it own Escape alone rather than also collapsing the
      // dock underneath in the same keypress.
      if (e.key === 'Escape' && !lightboxOpen) {
        setExpandedState(false)
        return
      }
      if (screen !== 'steps') return
      if (e.key === 'ArrowRight') {
        const next = steps[wizardIndex + 1]
        if (next) onStepEntered(`${next.groupIdx}-${next.stepIdx}`, next.stepNum)
        onAdvance(`${steps[wizardIndex].groupIdx}-${steps[wizardIndex].stepIdx}`)
      }
      if (e.key === 'ArrowLeft') {
        const prev = steps[wizardIndex - 1]
        if (prev) onStepEntered(`${prev.groupIdx}-${prev.stepIdx}`, prev.stepNum)
        onPrev()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setExpandedState/onStepEntered are new functions every render; they don't close over stale state
  }, [expanded, lightboxOpen, screen, steps, wizardIndex, onAdvance, onPrev])

  useEffect(() => {
    if (!expanded) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [expanded])

  // Sideways swipe on the step turns the page (docs/DESIGN.md §0): the next step comes from the reading direction's
  // far side, so in Hebrew a swipe to the right goes on, in English a swipe to the left.
  const stepSwipe = useRef<{ x: number; y: number } | null>(null)
  function goNext() {
    tick()
    if (wizardIndex < steps.length - 1) {
      const next = steps[wizardIndex + 1]
      if (next) onStepEntered(`${next.groupIdx}-${next.stepIdx}`, next.stepNum)
    }
    onAdvance(stepKey)
  }
  function goPrevious() {
    const prev = steps[wizardIndex - 1]
    if (!prev) return
    tick()
    onStepEntered(`${prev.groupIdx}-${prev.stepIdx}`, prev.stepNum)
    onPrev()
  }
  function handleStepSwipeEnd(e: React.TouchEvent) {
    const start = stepSwipe.current
    const touch = e.changedTouches[0]
    stepSwipe.current = null
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(touch.clientY - start.y)) return
    const forward = lang === 'he' ? dx > 0 : dx < 0
    if (forward && wizardIndex < steps.length - 1) goNext()
    else if (!forward) goPrevious()
  }

  const step = screen === 'steps' ? steps[wizardIndex] : undefined
  const stepKey = step ? `${step.groupIdx}-${step.stepIdx}` : ''
  const checked = step ? checkedSteps.has(stepKey) : false
  const existingTimer = step ? getTimerForStep(step.groupIdx, step.stepIdx) : undefined
  const stepTimer = (existingTimer && !existingTimer.done) ? existingTimer : displayedTimer
  const isLastStep = wizardIndex === steps.length - 1
  const stepIngredients = step
    ? ingredientsForStep({ instructionHe: step.instructionHe, instructionEn: step.instructionEn, ingredients })
    : []
  const amountText = (item: IngredientGroup['items'][number]) => {
    if (!item.amount) return null
    const unitCode = canonicalUnit(item.unit)
    const unit = lang === 'he' ? heUnit(unitCode, item.amount * multiplier) : unitCode
    const amount = scaleAmount(item.amount, multiplier)
    return unit ? `${amount} ${unit}` : amount
  }

  const currentStepText = screen === 'steps' ? steps[wizardIndex]?.instruction ?? '' : ''
  const collapsedStepLabel = screen === 'checklist' ? tx.ingredients : currentStepText

  return (
    <div
      ref={dockRef}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? tx.instructions : undefined}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={() => { if (!expanded) setExpandedState(true) }}
      // Cooking mode is always the dark set (docs/DESIGN.md §3): it reads from across the room and doesn't glare.
      className={`cook-dark print:hidden fixed inset-x-0 bottom-0 bg-bg text-ink transition-[height] duration-200 flex flex-col ${
        expanded ? 'top-0 z-70 pt-device-top pb-safe-bottom' : 'h-28 z-66 rounded-t-4xl pb-safe-bottom shadow-lg cursor-pointer'
      }`}
      dir={lang === 'he' ? 'rtl' : 'ltr'}
    >
      {expanded ? (
        <>
          <div className="flex h-16 shrink-0 items-center gap-2 px-2" onClick={e => e.stopPropagation()}>
            <button type="button"
              onClick={() => setExpandedState(false)}
              aria-label={tx.collapse}
              className={dockIconButton}
            >
              <ChevronDown aria-hidden className="size-6" />
            </button>
            <span className="flex-1 whitespace-nowrap text-2xl font-semibold tabular-nums text-saffron">{formatDockDuration(elapsedSeconds)}</span>
            <div className="flex items-center gap-1 shrink-0">
              <ActiveTimersButton timers={timers} lang={lang} tx={tx} onToggle={onToggleTimer} onRemove={onRemoveTimer} />
              {onEnterPip && typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                // Android has no automatic "enter PiP when backgrounded" -
                // requestPictureInPicture() must run inside a real tap's own
                // event handler, synchronously, or the browser silently
                // rejects it. This button IS that tap: pressing it before
                // switching apps is the only reliable way to get the
                // floating widget on Android (desktop still auto-enters via
                // the video's autopictureinpicture attribute regardless).
                <button type="button"
                  onClick={e => { e.stopPropagation(); onEnterPip() }}
                  aria-label={tx.minimizeToFloatingView}
                  title={tx.minimizeToFloatingView}
                  className={dockIconButton}
                >
                  <PictureInPicture2 aria-hidden className="size-5" />
                </button>
              )}
              <button type="button"
                onClick={e => { e.stopPropagation(); togglePauseCooking() }}
                aria-label={cookingPaused ? tx.continueCooking : tx.pauseCooking}
                title={cookingPaused ? tx.continueCooking : tx.pauseCooking}
                className={dockIconButton}
              >
                {cookingPaused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
              </button>
              <button type="button"
                onClick={e => { e.stopPropagation(); onStop() }}
                aria-label={tx.stopCooking}
                title={tx.stopCooking}
                className="flex h-11 items-center gap-2 rounded-full border border-tint/10 px-4 text-sm font-medium text-ink/80 transition-colors hover:border-tomato/40 hover:text-tomato phone:px-3"
              >
                <Square aria-hidden className="size-4" />
                {/* On a phone the clock, the timers, float, pause and stop don't all fit with this label: the clock got cut to "…7". */}
                <span className="phone:sr-only">{tx.stopCooking}</span>
              </button>
            </div>
          </div>

          {screen === 'checklist' ? (
            <div
              className="flex-1 overflow-y-auto px-6 py-6"
              onClick={e => e.stopPropagation()}
              onTouchStart={e => e.stopPropagation()}
              onTouchEnd={e => e.stopPropagation()}
            >
              <div className="mx-auto flex max-w-xl flex-col gap-6">
                {ingredients.map((group, gi) => {
                  const hasGroupLabel = !!(group.group || group.groupEn)
                  return (
                    <div key={gi}>
                      {hasGroupLabel && (
                        <h3 className="mb-2 text-xl font-semibold text-ink/60">
                          <TranslatedText
                            primary={lang === 'he' ? group.group : group.groupEn}
                            secondary={lang === 'he' ? group.groupEn : group.group}
                          />
                        </h3>
                      )}
                      <ul className="flex flex-col divide-y divide-tint/10">
                        {group.items.map((item, ii) => {
                          const ingredientKey = `${gi}-${ii}`
                          const itemChecked = checkedIngredients.has(ingredientKey)
                          return (
                            <li
                              key={ii}
                              onClick={() => onToggleIngredient(ingredientKey)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  onToggleIngredient(ingredientKey)
                                }
                              }}
                              role="checkbox"
                              aria-checked={itemChecked}
                              tabIndex={0}
                              className="flex min-h-14 cursor-pointer items-center gap-3 py-2 text-lg"
                              dir={lang === 'he' ? 'rtl' : 'ltr'}
                            >
                              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                itemChecked ? 'border-herb bg-herb text-bg' : 'border-tint/20 text-transparent'
                              }`}>
                                <Check aria-hidden className="size-4" strokeWidth={3} />
                              </span>
                              <span className={`w-24 shrink-0 text-end font-semibold tabular-nums transition-colors ${itemChecked ? 'text-ink/40 line-through' : 'text-ink'}`}>
                                {(() => {
                                  if (!item.amount) return null
                                  const scaled = item.amount * multiplier
                                  const amt = scaleAmount(item.amount, multiplier)
                                  const unitCode = canonicalUnit(item.unit)
                                  const unit = lang === 'he' ? heUnit(unitCode, scaled) : unitCode
                                  return unit ? `${amt} ${unit}` : amt
                                })()}
                              </span>
                              <span className={`transition-colors ${itemChecked ? 'text-ink/40 line-through' : 'text-ink/80'}`}>
                                {item.linkedRecipeId ? (
                                  <LinkedIngredientName recipeId={item.linkedRecipeId} lang={lang} />
                                ) : (
                                  <TranslatedText
                                    primary={lang === 'he' ? item.name : item.nameEn}
                                    secondary={lang === 'he' ? item.nameEn : item.name}
                                  />
                                )}
                                {(item.note || item.noteEn) && (
                                  <span className="text-ink/60 italic">
                                    {' ('}
                                    <TranslatedText
                                      primary={lang === 'he' ? item.note : item.noteEn}
                                      secondary={lang === 'he' ? item.noteEn : item.note}
                                    />
                                    {')'}
                                  </span>
                                )}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </div>
              <div className="mx-auto mt-8 max-w-xl">
                <button type="button"
                  onClick={() => {
                    setScreen('steps')
                    const first = steps[wizardIndex]
                    if (first) onStepEntered(`${first.groupIdx}-${first.stepIdx}`, first.stepNum)
                  }}
                  className="flex h-16 w-full items-center justify-center gap-2 rounded-full bg-ink text-lg font-semibold text-bg transition-opacity hover:opacity-90"
                >
                  {tx.next}
                  <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
                </button>
              </div>
            </div>
          ) : step && (
            <>
              <div aria-hidden className="flex h-1.5 shrink-0 gap-1 px-4">
                {steps.map((_, index) => (
                  <span key={index} className={`h-full flex-1 rounded-full transition-colors ${index <= wizardIndex ? 'bg-saffron' : 'bg-tint/15'}`} />
                ))}
              </div>
              <div
                // justify-center on a container whose content can exceed the
                // viewport clips the START of that content instead of just
                // letting it scroll - centering math positions the oversized
                // content symmetrically, pushing its top edge above the
                // scrollable area's actual top. Plain overflow-y-auto here
                // (no justify-center) plus m-auto on the inner wrapper below
                // keeps the "centered when it fits" look while staying fully
                // scrollable from the true top when content is too tall.
                className="flex-1 overflow-y-auto px-6 py-6 tablet:px-12"
                onClick={e => e.stopPropagation()}
                onTouchStart={e => { e.stopPropagation(); const touch = e.touches[0]; if (touch) stepSwipe.current = { x: touch.clientX, y: touch.clientY } }}
                onTouchEnd={e => { e.stopPropagation(); handleStepSwipeEnd(e) }}
              >
                <div key={stepKey} className="mx-auto flex max-w-3xl flex-col gap-6 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
                  <div className="flex items-end gap-3">
                    <span className={`text-7xl leading-none font-semibold tabular-nums ${checked ? 'text-herb' : 'text-saffron'}`}>
                      {checked ? <Check aria-hidden className="size-20" strokeWidth={3} /> : step.stepNum}
                    </span>
                    <span className="pb-2 text-lg text-ink/60">{tx.stepOf(wizardIndex + 1, steps.length)}</span>
                  </div>
                  <p className="font-display text-3xl leading-snug font-medium text-ink tablet:text-5xl tablet:leading-tight">
                    <TranslatedText
                      primary={lang === 'he' ? step.instructionHe : step.instructionEn}
                      secondary={lang === 'he' ? step.instructionEn : step.instructionHe}
                    />
                  </p>
                  {stepIngredients.length > 0 && (
                    <ul aria-label={tx.ingredients} className="flex flex-wrap gap-2">
                      {stepIngredients.map(({ key, item }) => (
                        <li key={key} className="flex items-baseline gap-2 rounded-full bg-surface px-4 py-2 text-lg text-ink">
                          {item.amount ? <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-saffron">{amountText(item)}</span> : null}
                          <TranslatedText
                            primary={lang === 'he' ? item.name : item.nameEn}
                            secondary={lang === 'he' ? item.nameEn : item.name}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {step.image && (
                    <img
                      src={resizedImage(step.image, 320)}
                      alt=""
                      onClick={() => onOpenLightbox(step.image!)}
                      className="max-w-xs w-full max-h-52 object-cover rounded-xl cursor-zoom-in"
                    />
                  )}
                  {step.tip && (
                    <p className="flex max-w-xl items-start gap-2 rounded-3xl bg-saffron/10 px-4 py-3 text-start text-lg text-ink/85">
                      <Lightbulb aria-hidden className="mt-1 size-5 shrink-0 text-saffron" />
                      <span>{step.tip}</span>
                    </p>
                  )}
                  {stepTimer && (
                    <div className="flex flex-col items-start gap-2">
                      <button type="button"
                        onClick={() => onToggleTimer(stepTimer.id)}
                        aria-label={stepTimer.running ? tx.pauseTimer : tx.resumeTimer}
                      >
                        <TimerRing fraction={stepTimer.totalSeconds > 0 ? stepTimer.remainingSeconds / stepTimer.totalSeconds : 0} size={128}>
                          {formatDockDuration(stepTimer.remainingSeconds)}
                        </TimerRing>
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    {step.timerMinutes && !(existingTimer && !existingTimer.done) && (
                      <button type="button"
                        onClick={() => onStartTimer(`${step.stepNum}: ${step.instruction}`, step.timerMinutes!, step.groupIdx, step.stepIdx)}
                        className="flex h-14 items-center gap-2 rounded-full bg-saffron px-6 text-lg font-semibold text-on-saffron transition-opacity hover:opacity-90"
                      >
                        <TimerIcon aria-hidden className="size-5" />
                        {tx.startTimerFor(tx.duration(step.timerMinutes))}
                      </button>
                    )}
                    <button type="button"
                      onClick={() => {
                        if (!checked && !isLastStep) {
                          const next = steps[wizardIndex + 1]
                          if (next) onStepEntered(`${next.groupIdx}-${next.stepIdx}`, next.stepNum)
                        }
                        onMarkDone(stepKey)
                      }}
                      className={`flex h-14 items-center gap-2 rounded-full px-6 text-lg font-medium transition-colors ${
                        checked ? 'bg-herb/15 text-herb' : 'bg-surface text-ink/85 hover:text-ink'
                      }`}
                    >
                      {checked ? (tx.done) : (tx.markDone)}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 px-4 py-4" onClick={e => e.stopPropagation()}>
                <button type="button"
                  onClick={goPrevious}
                  disabled={wizardIndex === 0}
                  aria-label={tx.previous}
                  className="flex size-16 shrink-0 items-center justify-center rounded-full bg-surface text-ink/85 transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowLeft aria-hidden className="size-6 rtl:-scale-x-100" />
                </button>
                <button type="button"
                  onClick={goNext}
                  className="flex h-16 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-xl font-semibold text-bg transition-opacity hover:opacity-90"
                >
                  {isLastStep ? tx.finish : tx.next}
                  {isLastStep ? <Check aria-hidden className="size-6" /> : <ArrowRight aria-hidden className="size-6 rtl:-scale-x-100" />}
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-tint/20" />
          <div className="flex-1 flex items-center px-5 gap-4">
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-sm text-ink/60">
                {tx.currentCookTime} <span className="tabular-nums font-semibold text-saffron">{formatDockDuration(elapsedSeconds)}</span>
              </p>
              <p className="line-clamp-2 text-lg leading-snug text-ink">{collapsedStepLabel}</p>
            </div>
            {displayedTimer && (
              <button type="button"
                onClick={e => { e.stopPropagation(); onToggleNearestTimer() }}
                aria-label={displayedTimer.running ? tx.pauseTimer : tx.resumeTimer}
                className="shrink-0"
              >
                <TimerRing fraction={displayedTimer.totalSeconds > 0 ? displayedTimer.remainingSeconds / displayedTimer.totalSeconds : 0} size={72}>
                  {formatDockDuration(displayedTimer.remainingSeconds)}
                </TimerRing>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
