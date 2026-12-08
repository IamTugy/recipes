import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useBackToClose } from '@/hooks/useBackToClose'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

export const presetMultipliers = [0.5, 1, 1.5, 2, 3, 4]
export const presetLabels: Record<number, string> = { 0.5: '½x', 1: '1x', 1.5: '1.5x', 2: '2x', 3: '3x', 4: '4x' }

const choice =
  'flex h-10 min-w-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-wine'

// How much to cook: six presets and a seventh choice for any number of servings, in one row of equal parts that
// fits a phone. The custom amount is typed in a small popover, so the row never wraps.
export function PortionPicker({ multiplier, customInput, onPreset, onCustom }: {
  multiplier: number
  customInput: string
  onPreset: (multiplier: number) => void
  onCustom: (servings: string) => void
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const [customOpen, setCustomOpen] = useState(false)
  useBackToClose({ open: customOpen, onClose: () => setCustomOpen(false) })
  const custom = customInput !== ''

  return (
    <div role="group" aria-label={tx.portions} className="grid w-full max-w-md grid-cols-7 gap-0.5 rounded-full bg-card p-1 shadow-sm">
      {presetMultipliers.map(m => {
        const active = multiplier === m && !custom
        return (
          <button
            type="button"
            key={m}
            onClick={() => onPreset(m)}
            aria-pressed={active}
            className={cn(choice, active ? 'bg-ink text-bg' : 'text-ink/70 hover:bg-tint/5 hover:text-ink')}
          >
            <span dir="ltr">{presetLabels[m]}</span>
          </button>
        )
      })}
      <Popover open={customOpen} onOpenChange={setCustomOpen}>
        <PopoverTrigger
          aria-label={tx.customNumberOfServings}
          aria-pressed={custom}
          className={cn(choice, custom ? 'bg-ink text-bg' : 'text-ink/70 hover:bg-tint/5 hover:text-ink')}
        >
          {custom ? customInput : <Pencil aria-hidden className="size-4" />}
        </PopoverTrigger>
        <PopoverContent side="bottom" align="end" className="w-60 rounded-2xl bg-card p-4">
          <form
            className="flex flex-col gap-3"
            onSubmit={event => { event.preventDefault(); setCustomOpen(false) }}
          >
            <label className="flex flex-col gap-2 text-sm font-medium text-ink">
              {tx.customNumberOfServings}
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="100"
                autoFocus
                value={customInput}
                onChange={event => onCustom(event.target.value)}
                placeholder={tx.qty}
                dir="ltr"
                className="h-12 rounded-xl border border-tint/10 bg-bg px-3 text-center text-lg text-ink outline-hidden focus:border-wine"
              />
            </label>
            <button type="submit" className="h-11 rounded-full bg-wine-fill text-sm font-semibold text-on-wine">
              {tx.portionsDone}
            </button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
}
