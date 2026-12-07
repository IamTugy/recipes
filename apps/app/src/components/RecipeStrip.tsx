import { Link } from '@tanstack/react-router'
import type { Recipe } from '../types'
import { useLanguage } from '../hooks/useLanguage'
import RecipePhoto from './RecipePhoto'
import TranslatedText from './TranslatedText'

interface RecipeStripProps {
  title: string
  recipes: Recipe[]
  loading?: boolean
}

// A titled row of recipes that scrolls sideways and snaps to each one; on a phone it runs to the screen's edge.
export default function RecipeStrip({ title, recipes, loading }: RecipeStripProps) {
  const { lang } = useLanguage()
  if (!loading && recipes.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-2xl font-semibold text-cream">{title}</h2>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none tablet:-mx-6 tablet:scroll-px-6 tablet:px-6 roomy:mx-0 roomy:px-0">
        {loading
          ? Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex w-40 shrink-0 flex-col gap-2">
              <div className="aspect-square animate-pulse rounded-2xl bg-tint/5" />
              <div className="h-4 w-28 animate-pulse rounded-sm bg-tint/5" />
            </div>
          ))
          : recipes.map(recipe => (
            <Link key={recipe.id} to="/recipes/$id" params={{ id: recipe.id }} className="group flex w-40 shrink-0 snap-start flex-col gap-2">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
                <RecipePhoto
                  recipe={recipe}
                  width={320}
                  className="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
                />
              </div>
              <p className="line-clamp-2 text-sm leading-snug font-medium text-cream transition-colors group-hover:text-amber">
                <TranslatedText
                  primary={lang === 'he' ? recipe.titleHe : recipe.title}
                  secondary={lang === 'he' ? recipe.title : recipe.titleHe}
                />
              </p>
            </Link>
          ))}
      </div>
    </section>
  )
}
