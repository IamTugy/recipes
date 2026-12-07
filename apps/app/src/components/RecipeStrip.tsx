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

// A titled row of tall photo cards that scrolls sideways and snaps to each one, the title set on the photo; on a phone
// it runs to the screen's edge.
export default function RecipeStrip({ title, recipes, loading }: RecipeStripProps) {
  const { lang } = useLanguage()
  if (!loading && recipes.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold text-ink">{title}</h2>
      <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 no-scrollbar tablet:-mx-8 tablet:scroll-px-8 tablet:px-8 roomy:mx-0 roomy:px-0">
        {loading
          ? Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="aspect-3/4 w-44 shrink-0 animate-pulse rounded-3xl bg-tint/5" />
          ))
          : recipes.map(recipe => (
            <Link key={recipe.id} to="/recipes/$id" params={{ id: recipe.id }} className="group relative aspect-3/4 w-44 shrink-0 snap-start overflow-hidden rounded-3xl bg-surface">
              <RecipePhoto
                recipe={recipe}
                width={640}
                className="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
              />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/75 to-transparent" />
              <p className="absolute inset-x-3 bottom-3 line-clamp-3 text-lg leading-tight font-semibold text-white">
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
