import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { format } from 'date-fns'
import { useMealPlan } from '@/hooks/useMealPlan'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { pickTonight } from '@/lib/tonight'
import type { Recipe } from '@/types'
import RecipePhoto from '../RecipePhoto'

// Kitchen opens on food (docs/DESIGN.md §0): one big photo of what's for dinner, today's planned recipe or the day's
// pick, its name in the book serif on the photo. The greeting rides above the name.
export function TonightHero({ recipes, greeting, now }: { recipes: Recipe[]; greeting: string; now: Date }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const today = format(now, 'yyyy-MM-dd')
  const { entries, loading } = useMealPlan(today, today)
  const tonight = useMemo(
    () => pickTonight({ recipes, plannedToday: entries.map(entry => entry.recipeId), now }),
    [recipes, entries, now],
  )

  if (loading && !tonight) return <div className="aspect-5/4 animate-pulse rounded-3xl bg-surface tablet:aspect-video" />
  if (!tonight) return null

  const { recipe, planned } = tonight
  const title = lang === 'he' ? (recipe.titleHe ?? recipe.title) : recipe.title
  return (
    <Link
      to="/recipes/$id"
      params={{ id: recipe.id }}
      className="group relative block aspect-5/4 overflow-hidden rounded-3xl bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wine tablet:aspect-video"
    >
      <RecipePhoto recipe={recipe} width={1200} loading="eager" fetchPriority="high" />
      <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 via-55% to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5 text-white tablet:p-8">
        <span className="text-base font-semibold text-white/90">
          {greeting}. {planned ? tx.kitchenTonightPlanned : tx.kitchenTonightIdea}
        </span>
        <h2 className="font-display text-3xl leading-tight font-bold tablet:text-5xl">{title}</h2>
        <span className="text-base text-white/85">
          {tx.duration(recipe.prepTime + recipe.cookTime)}, {tx.servingsCount(recipe.servings)}
        </span>
      </div>
    </Link>
  )
}
