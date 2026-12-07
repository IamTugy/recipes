import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { BookOpen, ChefHat, ChevronRight, Repeat, Timer } from 'lucide-react'
import { useCookHistory } from '../hooks/useCookHistory'
import { useRecipes } from '../hooks/useRecipes'
import { useLanguage } from '../hooks/useLanguage'
import { buttonVariants } from './ui/button'
import { EmptyState } from './EmptyState'
import RecipePhoto from './RecipePhoto'
import { t } from '../i18n'

// What you've cooked: three totals, cooks per month, your most-cooked recipes, then every cook, newest first.
export default function CookHistoryPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const locale = lang === 'he' ? 'he-IL' : 'en-US'
  const { stats, entries, loading } = useCookHistory()
  const { recipes } = useRecipes()
  const recipeById = new Map(recipes.map(r => [r.id, r]))
  const monthLabel = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString(locale, { month: 'short' })

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 print:hidden tablet:px-6 roomy:pt-24">
      <h1 className="font-serif text-4xl leading-tight font-semibold text-cream">{tx.cookHistory}</h1>

      {loading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-tint/5" />)}
          </div>
          <div className="h-56 animate-pulse rounded-3xl bg-tint/5" />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<ChefHat aria-hidden />}
          title={tx.cookHistory}
          description={tx.noCookHistoryYet}
          action={<Link to="/" className={buttonVariants({ size: 'touch' })}><BookOpen aria-hidden />{tx.homeTitle}</Link>}
        />
      ) : (
        <>
          {stats && (
            <dl className="grid grid-cols-3 gap-3">
              <Stat icon={<ChefHat aria-hidden />} label={tx.recipesCooked} value={String(stats.totalRecipesCooked)} />
              <Stat icon={<Repeat aria-hidden />} label={tx.timesCooked2} value={String(stats.totalCooks)} />
              <Stat icon={<Timer aria-hidden />} label={tx.totalTimeCooking} value={tx.duration(Math.round(stats.totalTimeSpentSeconds / 60))} />
            </dl>
          )}

          {stats && stats.cooksByMonth.length > 0 && (
            <section className="flex flex-col gap-3 rounded-3xl border border-tint/10 bg-card p-4">
              <h2 className="font-serif text-2xl font-semibold text-cream">{tx.cooksPerMonth}</h2>
              <ResponsiveContainer width="100%" height={180} className="text-sm text-cream/60">
                <BarChart data={stats.cooksByMonth}>
                  <XAxis dataKey="month" tickFormatter={monthLabel} stroke="currentColor" tickLine={false} axisLine={false} reversed={lang === 'he'} />
                  <YAxis allowDecimals={false} stroke="currentColor" tickLine={false} axisLine={false} width={24} orientation={lang === 'he' ? 'right' : 'left'} />
                  <Tooltip
                    cursor={{ fill: 'rgb(var(--tint) / 0.05)' }}
                    labelFormatter={label => monthLabel(String(label))}
                    contentStyle={{ background: 'rgb(var(--card))', border: '1px solid rgb(var(--tint) / 0.1)', borderRadius: 12, color: 'rgb(var(--cream))' }}
                  />
                  {/* SVG fill attributes ignore CSS variables: the bars take the amber token through currentColor. */}
                  <Bar dataKey="count" fill="currentColor" className="text-amber" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </section>
          )}

          {stats && stats.mostCooked.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-serif text-2xl font-semibold text-cream">{tx.mostCookedRecipes}</h2>
              <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none tablet:-mx-6 tablet:px-6">
                {stats.mostCooked.map(r => {
                  const recipe = recipeById.get(r.recipeId)
                  return (
                    <li key={r.recipeId} className="w-36 shrink-0 snap-start">
                      <Link to="/cook-history/$recipeId" params={{ recipeId: r.recipeId }} className="group flex flex-col gap-2">
                        <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
                          {recipe && <RecipePhoto recipe={recipe} width={320} />}
                          <span className="absolute end-2 bottom-2 rounded-full bg-amber px-2.5 py-1 text-xs font-semibold text-bg">{tx.timesCooked(r.count)}</span>
                        </div>
                        <span className="line-clamp-2 text-sm font-medium text-cream group-hover:text-amber">{r.recipeTitle}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
            {entries.map(entry => {
              const recipe = recipeById.get(entry.recipeId)
              return (
                <li key={`${entry.recipeId}-${entry.finishedAt}`}>
                  <Link
                    to="/cook-history/$recipeId"
                    params={{ recipeId: entry.recipeId }}
                    className="flex items-center gap-3 p-3 transition-colors hover:bg-tint/5"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-surface">
                      {recipe && <RecipePhoto recipe={recipe} width={160} />}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-base font-medium text-cream">{entry.recipeTitle}</span>
                      <span className="text-sm text-cream/60">
                        {new Date(entry.finishedAt).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}
                        {' · '}
                        {tx.duration(Math.round(entry.totalDurationSeconds / 60))}
                      </span>
                    </div>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-cream/40 rtl:rotate-180" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl border border-tint/10 bg-card p-4 [&_svg]:size-5">
      <span className="text-amber">{icon}</span>
      <dt className="order-last text-sm text-cream/60">{label}</dt>
      <dd className="font-serif text-2xl leading-tight font-semibold text-cream tablet:text-3xl">{value}</dd>
    </div>
  )
}
