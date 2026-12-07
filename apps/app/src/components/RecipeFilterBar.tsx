import { useState, type ReactNode } from 'react'
import { Grid3x3, LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import type { Category, Difficulty } from '../types'
import { categoryEmoji, t } from '../i18n'
import { DIFFICULTY_FILTERS, DIETARY_FILTERS, KOSHER_FILTERS } from '../lib/filterDefinitions'
import { useDevice } from '@/hooks/useDevice'
import { cn } from '@/lib/utils'
import { sheetSide } from '@/lib/sheetSide'
import { Sheet, SheetContent, SheetTitle } from './ui/sheet'
import FilterInfoPopover from './FilterInfoPopover'
import AppSelect from './ui/AppSelect'

export interface ExtraChip {
  key: string
  label: ReactNode
  active: boolean
  onClick: () => void
}

export type SortOption = 'rating' | 'quickest' | 'newest'

export type ViewMode = 'grid' | 'list' | 'tiles'

interface RecipeFilterBarProps {
  lang: 'he' | 'en'
  categories: Category[]
  activeCategories: Set<Category>
  onToggleCategory: (cat: Category) => void
  onClearCategories: () => void
  extraChips?: ExtraChip[]
  activeDifficulties: Set<Difficulty>
  onToggleDifficulty: (d: Difficulty) => void
  activeDietary: Set<string>
  onToggleDietary: (d: string) => void
  activeKosher: Set<string>
  onToggleKosher: (k: string) => void
  canGroup: boolean
  groupByDish: boolean
  onToggleGroup: () => void
  /** Extra page-specific filter (e.g. MyRecipesPage's status dropdown), rendered at the top of the filters sheet. */
  advancedExtra?: ReactNode
  sortBy: SortOption
  onSortChange: (s: SortOption) => void
  viewMode: ViewMode
  onViewModeChange: (v: ViewMode) => void
  resultCount: number
  totalCount: number
  hasActiveFilters: boolean
  onClearAll: () => void
}

const chip = (active: boolean) => cn(
  'flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber',
  active ? 'border-amber/40 bg-amber/15 text-amber' : 'border-tint/10 bg-card text-cream/80 hover:border-tint/20 hover:text-cream',
)

// Browse controls shared by Home and My Cookbook: a row of quick chips (categories, favourites), then the count, sort
// and layout. Difficulty, diet, kosher and grouping live in a filters sheet, from the bottom on a phone and the side
// elsewhere, so the row stays one line.
export default function RecipeFilterBar({
  lang, categories, activeCategories, onToggleCategory, onClearCategories, extraChips,
  activeDifficulties, onToggleDifficulty, activeDietary, onToggleDietary, activeKosher, onToggleKosher,
  canGroup, groupByDish, onToggleGroup, advancedExtra,
  sortBy, onSortChange, viewMode, onViewModeChange,
  resultCount, totalCount, hasActiveFilters, onClearAll,
}: RecipeFilterBarProps) {
  const tx = t[lang]
  const device = useDevice()
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheetActiveCount = activeDifficulties.size + activeDietary.size + activeKosher.size + (groupByDish ? 1 : 0)
  const views = [
    { mode: 'grid' as const, label: tx.gridView, Icon: LayoutGrid },
    { mode: 'tiles' as const, label: tx.tilesView, Icon: Grid3x3 },
    { mode: 'list' as const, label: tx.listView, Icon: List },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none tablet:-mx-6 tablet:px-6 roomy:mx-0 roomy:flex-wrap roomy:px-0">
        <button type="button" onClick={() => setSheetOpen(true)} className={chip(sheetActiveCount > 0)}>
          <SlidersHorizontal aria-hidden className="size-4" />
          {tx.filters}
          {sheetActiveCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-amber text-xs text-bg">{sheetActiveCount}</span>
          )}
        </button>
        <button type="button" onClick={onClearCategories} className={chip(activeCategories.size === 0)}>
          {tx.categories.all}
        </button>
        {extraChips?.map(extra => (
          <button type="button" key={extra.key} onClick={extra.onClick} className={chip(extra.active)}>
            {extra.label}
          </button>
        ))}
        {categories.map(category => (
          <button type="button" key={category} onClick={() => onToggleCategory(category)} className={chip(activeCategories.has(category))}>
            <span aria-hidden>{categoryEmoji[category]}</span>
            {tx.categories[category]}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-sm text-cream/70">
          {hasActiveFilters ? `${resultCount} / ${totalCount}` : totalCount} {tx.recipes}
          {hasActiveFilters && (
            <button type="button" onClick={onClearAll} className="ms-3 font-medium text-amber hover:underline">
              {tx.clearFilters}
            </button>
          )}
        </p>
        <AppSelect
          value={sortBy}
          onValueChange={value => onSortChange(value as SortOption)}
          triggerClassName="h-10 rounded-xl border border-tint/10 bg-card px-3 text-sm text-cream/80 transition-colors hover:border-tint/20"
          options={[
            { value: 'rating', label: tx.topRated },
            { value: 'quickest', label: tx.quickest },
            { value: 'newest', label: tx.newest },
          ]}
        />
        <div role="group" className="flex h-10 items-center gap-0.5 rounded-xl border border-tint/10 bg-card p-1">
          {views.map(({ mode, label, Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => onViewModeChange(mode)}
              aria-label={label}
              aria-pressed={viewMode === mode}
              className={cn(
                'flex h-full w-9 items-center justify-center rounded-lg transition-colors',
                viewMode === mode ? 'bg-amber/15 text-amber' : 'text-cream/50 hover:text-cream',
              )}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side={device.kind === 'phone' ? 'bottom' : sheetSide({ edge: 'end', lang })}
          dir={lang === 'he' ? 'rtl' : 'ltr'}
          className="max-h-dvh gap-6 overflow-y-auto border-tint/10 bg-bg p-6 pb-safe-bottom phone:rounded-t-3xl phone:p-4"
        >
          <SheetTitle className="font-serif text-2xl font-semibold text-cream">{tx.filters}</SheetTitle>
          {advancedExtra}
          <FilterGroup title={tx.difficulty2}>
            {DIFFICULTY_FILTERS.map(filter => (
              <InfoChip key={filter.key} active={activeDifficulties.has(filter.key as Difficulty)} onClick={() => onToggleDifficulty(filter.key as Difficulty)} label={filter.label[lang]} info={filter.tooltip[lang]} />
            ))}
          </FilterGroup>
          <FilterGroup title={tx.dietary}>
            {DIETARY_FILTERS.map(filter => (
              <InfoChip key={filter.key} active={activeDietary.has(filter.key)} onClick={() => onToggleDietary(filter.key)} label={filter.label[lang]} info={filter.tooltip[lang]} />
            ))}
          </FilterGroup>
          <FilterGroup title={tx.kosher}>
            {KOSHER_FILTERS.map(filter => (
              <InfoChip key={filter.key} active={activeKosher.has(filter.key)} onClick={() => onToggleKosher(filter.key)} label={filter.label[lang]} info={filter.tooltip[lang]} />
            ))}
          </FilterGroup>
          {canGroup && (
            <FilterGroup title={tx.display}>
              <button type="button" onClick={onToggleGroup} className={chip(groupByDish)}>{tx.groupSameDish}</button>
            </FilterGroup>
          )}
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="mt-auto h-14 w-full shrink-0 rounded-2xl bg-amber text-base font-semibold text-bg transition-opacity hover:opacity-90"
          >
            {tx.showResults(resultCount)}
          </button>
        </SheetContent>
      </Sheet>
    </div>
  )
}

// A filter chip with an explanation beside its label; the two are sibling buttons, never one inside the other.
function InfoChip({ active, onClick, label, info }: { active: boolean; onClick: () => void; label: string; info: string }) {
  return (
    <span className={cn(chip(active), 'gap-0 p-0')}>
      <button type="button" onClick={onClick} aria-pressed={active} className="flex h-full items-center ps-4 pe-2">{label}</button>
      <span className="flex h-full items-center pe-3"><FilterInfoPopover text={info} /></span>
    </span>
  )
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-cream/70">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
