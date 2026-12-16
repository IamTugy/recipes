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
  'flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-wine',
  active ? 'bg-ink text-bg' : 'bg-card text-ink/80 shadow-sm hover:text-ink',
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
      {/* Bleeds to the screen edges through the page's own gutter (px-5, tablet:px-8): a page with a narrower gutter
          would make the whole screen scroll sideways. */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar tablet:-mx-8 tablet:px-8 roomy:mx-0 roomy:flex-wrap roomy:px-0">
        <button type="button" onClick={() => setSheetOpen(true)} className={chip(sheetActiveCount > 0)}>
          <SlidersHorizontal aria-hidden className="size-4" />
          {tx.filters}
          {sheetActiveCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-wine-fill text-xs text-bg">{sheetActiveCount}</span>
          )}
        </button>
        <button type="button" onClick={onClearCategories} className={chip(activeCategories.size === 0)}>
          {tx.categories.all}
        </button>
        {extraChips?.map(extra => (
          <button type="button" key={extra.key} onClick={extra.onClick} aria-pressed={extra.active} className={chip(extra.active)}>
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
        <p className="min-w-0 flex-1 truncate text-sm text-ink/70">
          {hasActiveFilters ? `${resultCount} / ${totalCount}` : totalCount} {tx.recipes}
          {hasActiveFilters && (
            <button type="button" onClick={onClearAll} className="ms-3 font-medium text-wine hover:underline">
              {tx.clearFilters}
            </button>
          )}
        </p>
        <AppSelect
          value={sortBy}
          onValueChange={value => onSortChange(value as SortOption)}
          triggerClassName="h-10 rounded-xl border border-tint/10 bg-card px-3 text-sm text-ink/80 transition-colors hover:border-tint/20"
          options={[
            { value: 'rating', label: tx.topRated },
            { value: 'quickest', label: tx.quickest },
            { value: 'newest', label: tx.newest },
          ]}
        />
        <div role="group" className="flex h-11 items-center gap-0.5 rounded-full bg-card p-1 shadow-sm">
          {views.map(({ mode, label, Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => onViewModeChange(mode)}
              aria-label={label}
              aria-pressed={viewMode === mode}
              className={cn(
                'flex h-full w-10 items-center justify-center rounded-full transition-colors',
                viewMode === mode ? 'bg-wine/15 text-wine' : 'text-ink/50 hover:text-ink',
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
          className="max-h-dvh gap-6 overflow-y-auto border-tint/10 bg-bg p-6 phone:rounded-t-3xl phone:p-4"
        >
          <SheetTitle className="text-2xl font-semibold text-ink">{tx.filters}</SheetTitle>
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
            className="mt-auto h-14 w-full shrink-0 rounded-2xl bg-wine-fill text-base font-semibold text-bg transition-opacity hover:opacity-90"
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
      <h3 className="text-sm font-medium text-ink/70">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
