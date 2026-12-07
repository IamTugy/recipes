import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { addDays, format, isToday, startOfDay } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Search, ShoppingBasket, X } from 'lucide-react'
import { useMealPlan, type MealPlanEntry, type MealType } from '../hooks/useMealPlan'
import { useRecipes } from '../hooks/useRecipes'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import { useDevice } from '@/hooks/useDevice'
import { cn } from '@/lib/utils'
import { sheetSide } from '@/lib/sheetSide'
import { normalizeForSearch } from '@/lib/normalizeForSearch'
import type { Recipe } from '../types'
import RecipePhoto from './RecipePhoto'
import { Sheet, SheetContent, SheetTitle } from './ui/sheet'
import { Button } from './ui/button'
import { t, canonicalUnit } from '../i18n'

interface MealPlanPageProps {
  onAddToShoppingList: (items: { name: string; amount: number | null; unit: string }[]) => void
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

// The API stores plain local dates ("2026-12-07"), never a UTC timestamp.
const isoDate = (day: Date) => format(day, 'yyyy-MM-dd')

// The planner: seven days from today (or a week before or after), each a row of what's planned with a photo, and a
// sheet to add a recipe to a day.
export default function MealPlanPage({ onAddToShoppingList }: MealPlanPageProps) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const locale = lang === 'he' ? 'he-IL' : 'en-US'
  const { showToast } = useToast()
  const { recipes } = useRecipes()
  const [weekOffset, setWeekOffset] = useState(0)
  const [pickerDay, setPickerDay] = useState<Date | null>(null)

  const days = useMemo(() => {
    const first = addDays(startOfDay(new Date()), weekOffset * 7)
    return Array.from({ length: 7 }, (_, i) => addDays(first, i))
  }, [weekOffset])

  const { entries, loading, addEntry, removeEntry } = useMealPlan(isoDate(days[0]), isoDate(days[6]))
  const recipeById = useMemo(() => new Map(recipes.map(r => [r.id, r])), [recipes])

  const mealTypeLabel: Record<MealType, string> = {
    breakfast: tx.breakfast,
    lunch: tx.lunch,
    dinner: tx.dinner,
    snack: tx.snack,
  }

  async function handleAdd({ day, recipeId, mealType }: { day: Date; recipeId: string; mealType: MealType }) {
    try {
      await addEntry(isoDate(day), recipeId, mealType)
      setPickerDay(null)
    } catch {
      showToast(tx.failedToAdd, 'error')
    }
  }

  function addWeekToShoppingList() {
    const items = entries.flatMap(entry => {
      const recipe = recipeById.get(entry.recipeId)
      if (!recipe) return []
      return recipe.ingredients.flatMap(group => group.items
        // A linked ingredient represents "make this other recipe as a component," not a literal item to buy.
        .filter(item => !item.linkedRecipeId)
        .map(item => ({
          name: lang === 'he' ? item.name : (item.nameEn ?? item.name),
          amount: item.amount || null,
          unit: canonicalUnit(item.unit),
        })))
    })
    onAddToShoppingList(items)
    showToast(tx.shoppingItemsAdded(items.length))
  }

  const range = `${days[0].toLocaleDateString(locale, { day: 'numeric', month: 'short' })} - ${days[6].toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
  const weekButton = 'flex size-11 items-center justify-center rounded-xl text-cream/80 transition-colors hover:bg-tint/5 hover:text-cream'

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:pt-24">
      <header className="flex flex-col gap-4">
        <h1 className="font-serif text-4xl leading-tight font-semibold text-cream">{tx.mealPlan}</h1>
        <div className="flex items-center gap-1 self-start rounded-2xl border border-tint/10 bg-card p-1">
          <button type="button" onClick={() => setWeekOffset(w => w - 1)} aria-label={tx.prevWeek} className={weekButton}>
            <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            aria-label={tx.thisWeek}
            className={cn('h-11 min-w-36 rounded-xl px-3 text-base font-medium', weekOffset === 0 ? 'text-amber' : 'text-cream hover:bg-tint/5')}
          >
            {weekOffset === 0 ? tx.thisWeek : range}
          </button>
          <button type="button" onClick={() => setWeekOffset(w => w + 1)} aria-label={tx.nextWeek} className={weekButton}>
            <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
          </button>
        </div>
        {entries.length > 0 && (
          <Button size="touch" variant="outline" className="self-start" onClick={addWeekToShoppingList}>
            <ShoppingBasket aria-hidden />
            {tx.addThisWeekSIngredientsTo}
          </Button>
        )}
      </header>

      <ol className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
        {days.map(day => {
          const dayEntries = entries.filter(e => e.date === isoDate(day))
          const today = isToday(day)
          return (
            <li key={isoDate(day)} className="flex gap-4 p-4">
              <div className={cn('flex w-12 shrink-0 flex-col items-center pt-1', today ? 'text-amber' : 'text-cream/70')}>
                <span className="text-sm font-medium">{day.toLocaleDateString(locale, { weekday: 'short' })}</span>
                <span className="font-serif text-3xl leading-none font-semibold">{day.getDate()}</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {loading ? (
                  <div className="h-14 animate-pulse rounded-2xl bg-tint/5" />
                ) : dayEntries.map(entry => (
                  <PlannedMeal
                    key={entry.id}
                    entry={entry}
                    recipe={recipeById.get(entry.recipeId)}
                    lang={lang}
                    mealLabel={mealTypeLabel[entry.mealType]}
                    removeLabel={tx.removeItem}
                    onRemove={() => removeEntry(entry.id)}
                  />
                ))}
                {!loading && dayEntries.length === 0 && <p className="pt-2 text-base text-cream/50">{tx.nothingPlanned}</p>}
                <button
                  type="button"
                  onClick={() => setPickerDay(day)}
                  className="flex h-11 items-center gap-1.5 self-start rounded-xl px-2 text-base font-medium text-amber transition-colors hover:bg-amber/10"
                >
                  <Plus aria-hidden className="size-5" />
                  {tx.addRecipe}
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <RecipePickerSheet
        day={pickerDay}
        recipes={recipes}
        lang={lang}
        mealTypeLabel={mealTypeLabel}
        onClose={() => setPickerDay(null)}
        onPick={handleAdd}
      />
    </div>
  )
}

function PlannedMeal({ entry, recipe, lang, mealLabel, removeLabel, onRemove }: {
  entry: MealPlanEntry
  recipe: Recipe | undefined
  lang: 'he' | 'en'
  mealLabel: string
  removeLabel: string
  onRemove: () => void
}) {
  const title = recipe ? (lang === 'he' ? (recipe.titleHe ?? recipe.title) : recipe.title) : entry.recipeId
  return (
    <div className="flex items-center gap-2">
      <Link to="/recipes/$id" params={{ id: entry.recipeId }} className="group flex min-w-0 flex-1 items-center gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-surface">
          {recipe && <RecipePhoto recipe={recipe} width={160} />}
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-cream/60">{mealLabel}</span>
          <span className="truncate text-base font-medium text-cream group-hover:text-amber">{title}</span>
        </div>
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-cream/50 transition-colors hover:bg-terra/10 hover:text-terra"
      >
        <X aria-hidden className="size-5" />
      </button>
    </div>
  )
}

function RecipePickerSheet({ day, recipes, lang, mealTypeLabel, onClose, onPick }: {
  day: Date | null
  recipes: Recipe[]
  lang: 'he' | 'en'
  mealTypeLabel: Record<MealType, string>
  onClose: () => void
  onPick: (pick: { day: Date; recipeId: string; mealType: MealType }) => void
}) {
  const tx = t[lang]
  const device = useDevice()
  const [mealType, setMealType] = useState<MealType>('dinner')
  const [query, setQuery] = useState('')
  const titleOf = (r: Recipe) => (lang === 'he' ? (r.titleHe ?? r.title) : r.title)
  const needle = normalizeForSearch(query)
  const matches = needle ? recipes.filter(r => normalizeForSearch(`${r.title} ${r.titleHe ?? ''}`).includes(needle)) : recipes
  const dayName = day?.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { weekday: 'long' }) ?? ''

  return (
    <Sheet open={day !== null} onOpenChange={open => { if (!open) { onClose(); setQuery('') } }}>
      <SheetContent
        side={device.kind === 'phone' ? 'bottom' : sheetSide({ edge: 'end', lang })}
        dir={lang === 'he' ? 'rtl' : 'ltr'}
        className="max-h-dvh gap-4 border-tint/10 bg-bg p-6 pb-safe-bottom phone:rounded-t-3xl phone:p-4"
      >
        <SheetTitle className="font-serif text-2xl font-semibold text-cream">{tx.addToDay(dayName)}</SheetTitle>
        <div role="radiogroup" aria-label={tx.mealType} className="flex gap-1 rounded-2xl border border-tint/10 bg-card p-1">
          {MEAL_TYPES.map(type => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={mealType === type}
              onClick={() => setMealType(type)}
              className={cn('h-10 flex-1 rounded-xl text-sm font-medium transition-colors', mealType === type ? 'bg-amber text-bg' : 'text-cream/70 hover:text-cream')}
            >
              {mealTypeLabel[type]}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-cream/50" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={tx.searchRecipes}
            aria-label={tx.searchRecipes}
            className="input-field ps-12"
          />
        </div>
        <ul className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto">
          {matches.map(r => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => day && onPick({ day, recipeId: r.id, mealType })}
                className="flex w-full items-center gap-3 rounded-2xl p-2 text-start transition-colors hover:bg-tint/5"
              >
                <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-surface">
                  <RecipePhoto recipe={r} width={160} />
                </div>
                <span className="truncate text-base font-medium text-cream">{titleOf(r)}</span>
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}
