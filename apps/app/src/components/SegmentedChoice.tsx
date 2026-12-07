import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type SegmentedOption<T extends string> = { value: T; label: string }

type Props<T extends string> = {
  /** What the choice is about, read by screen readers. */
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}

// Pick exactly one of a few options (2 to 4), all visible at once: a view mode, a unit system, a servings preset.
// Tapping the selected option keeps it selected; there is always a value.
export function SegmentedChoice<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next: string[]) => {
        const picked = options.find(option => option.value === next[0])
        if (picked) onChange(picked.value)
      }}
      spacing={0}
      className="w-full rounded-2xl bg-surface p-1"
    >
      {options.map(option => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="h-11 flex-1 rounded-xl px-4 text-sm font-medium text-cream/70 data-pressed:bg-card data-pressed:text-cream data-pressed:shadow-sm"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
