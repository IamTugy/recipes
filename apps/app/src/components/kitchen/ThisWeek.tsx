import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { addDays, format, isToday, startOfDay } from 'date-fns'
import { CalendarPlus, ChevronRight } from 'lucide-react'
import { useMealPlan } from '@/hooks/useMealPlan'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Recipe } from '@/types'
import RecipePhoto from '../RecipePhoto'

const isoDate = (day: Date) => format(day, 'yyyy-MM-dd')

// Kitchen's "this week" row (docs/DESIGN.md §2): what the family planned for the next seven days, today first and
// marked in saffron. With nothing planned it is one quiet invitation to plan the week.
export function ThisWeek({ recipes }: { recipes: Recipe[] }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const locale = lang === 'he' ? 'he-IL' : 'en-US'
  const range = useMemo(() => {
    const today = startOfDay(new Date())
    return { start: isoDate(today), end: isoDate(addDays(today, 6)) }
  }, [])
  const { entries, loading } = useMealPlan(range.start, range.end)
  const planned = useMemo(() => entries
    .map(entry => ({ entry, recipe: recipes.find(recipe => recipe.id === entry.recipeId) }))
    .filter(row => row.recipe)
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date)), [entries, recipes])

  if (loading) return <div className="h-40 animate-pulse rounded-3xl bg-tint/5" />

  if (planned.length === 0) {
    return (
      <Link to="/meal-plan" className="flex min-h-20 items-center gap-4 rounded-3xl bg-card p-4 transition-colors hover:bg-cobalt/5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-cobalt/12 text-cobalt">
          <CalendarPlus aria-hidden className="size-6" />
        </span>
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="text-lg font-semibold text-ink">{tx.kitchenPlanWeek}</span>
          <span className="text-sm text-ink/70">{tx.kitchenPlanWeekHint}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 text-ink/40 rtl:rotate-180" />
      </Link>
    )
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-2xl font-semibold text-ink">{tx.kitchenThisWeek}</h2>
        <Link to="/meal-plan" className="text-sm font-medium text-cobalt">{tx.kitchenOpenPlan}</Link>
      </div>
      <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 no-scrollbar tablet:-mx-8 tablet:scroll-px-8 tablet:px-8 roomy:mx-0 roomy:px-0">
        {planned.map(({ entry, recipe }) => {
          const day = new Date(`${entry.date}T12:00:00`)
          const today = isToday(day)
          return recipe && (
            <li key={entry.id} className="w-36 shrink-0 snap-start">
              <Link to="/recipes/$id" params={{ id: recipe.id }} className="group flex flex-col gap-2">
                <div className="relative aspect-square overflow-hidden rounded-3xl bg-surface">
                  <RecipePhoto recipe={recipe} width={320} />
                  <span className={cn(
                    'absolute top-2 start-2 rounded-full px-2.5 py-1 text-xs font-semibold',
                    today ? 'bg-saffron text-on-saffron' : 'bg-card/90 text-ink',
                  )}>
                    {today ? tx.kitchenToday : day.toLocaleDateString(locale, { weekday: 'long' })}
                  </span>
                </div>
                <span className="line-clamp-2 text-sm leading-snug font-medium text-ink group-hover:text-cobalt">
                  {lang === 'he' ? (recipe.titleHe ?? recipe.title) : recipe.title}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
