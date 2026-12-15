import { Link, useNavigate } from '@tanstack/react-router'
import { Clock, Heart, Pencil, Star } from 'lucide-react'
import type { Recipe } from '../types'
import { isRecentlyAdded } from '../utils/format'
import { t, difficultyColor } from '../i18n'
import { useLanguage } from '../hooks/useLanguage'
import { useTranslatedText } from '../hooks/useTranslatedText'
import { cn } from '@/lib/utils'
import Highlight from './Highlight'
import RecipePhoto from './RecipePhoto'

interface RecipeCardProps {
  recipe: Recipe
  index: number
  searchQuery: string
  isFavorite: boolean
  onToggleFavorite: (slug: string) => void
  statusBadge?: { label: string; className: string }
  editable?: boolean
  imageLoading?: 'eager' | 'lazy'
  imageFetchPriority?: 'high' | 'auto'
  // From My recipes: open the owner's latest version (the draft), not the published one.
  version?: 'draft'
}

// 36px to the eye, 44px to the finger (the ::after ring).
const photoButton =
  'relative flex size-9 shrink-0 items-center after:absolute after:-inset-1 after:content-[\'\'] justify-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-wine'

// A recipe in a grid: the photo carries it, the title under it, then time, difficulty and rating. The
// description shows once a card is wide enough to read it (tablet and up).
export default function RecipeCard({
  recipe, index, searchQuery, isFavorite, onToggleFavorite, statusBadge, editable, imageLoading, imageFetchPriority, version,
}: RecipeCardProps) {
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const totalTime = recipe.prepTime + recipe.cookTime

  const { text: displayTitle, loading: titleLoading } = useTranslatedText(
    lang === 'he' ? recipe.titleHe : recipe.title,
    lang === 'he' ? recipe.title : recipe.titleHe,
  )
  const { text: displayDescription, loading: descriptionLoading } = useTranslatedText(
    lang === 'he' ? recipe.description : recipe.descriptionEn,
    lang === 'he' ? recipe.descriptionEn : recipe.description,
  )
  const isNew = isRecentlyAdded(recipe.createdAt)

  return (
    <Link
      to="/recipes/$id"
      params={{ id: recipe.id }}
      search={{ version }}
      className="group flex h-full flex-col gap-3 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wine"
    >
      <div className="relative aspect-4/3 overflow-hidden rounded-3xl bg-surface">
        <RecipePhoto
          recipe={recipe}
          width={640}
          alt={displayTitle}
          className="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
          loading={imageLoading ?? (index < 4 ? 'eager' : 'lazy')}
          fetchPriority={imageFetchPriority ?? (index === 0 ? 'high' : 'auto')}
        />
        {/* Badges stack down the start edge so a narrow phone card never squeezes the buttons. */}
        <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col items-start gap-1">
            {isNew && <span className="rounded-full bg-wine-fill px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-on-wine">{tx.newRecipe}</span>}
            {statusBadge && <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap', statusBadge.className)}>{statusBadge.label}</span>}
          </div>
          <div className="flex shrink-0 gap-2">
            {editable && (
              <button
                type="button"
                onClick={event => { event.preventDefault(); navigate({ to: '/recipes/$id/edit', params: { id: recipe.id } }) }}
                className={photoButton}
                aria-label={tx.editRecipe}
              >
                <Pencil aria-hidden className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={event => { event.preventDefault(); onToggleFavorite(recipe.id) }}
              className={cn(photoButton, isFavorite && 'bg-tomato text-white hover:bg-tomato')}
              aria-label={isFavorite ? tx.removeFromFavorites : tx.addToFavorites}
              aria-pressed={isFavorite}
            >
              <Heart aria-hidden className="size-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 px-1">
        <h3 className="line-clamp-2 text-lg leading-tight font-semibold text-ink transition-colors group-hover:text-wine tablet:text-xl">
          {titleLoading
            ? <span className="inline-block h-5 w-2/3 animate-pulse rounded-sm bg-tint/10" />
            : <Highlight text={displayTitle} query={searchQuery} />}
        </h3>
        <p className="line-clamp-2 text-sm leading-relaxed text-ink/70 phone:hidden">
          {descriptionLoading
            ? <span className="inline-block h-3 w-full animate-pulse rounded-sm bg-tint/10" />
            : <Highlight text={displayDescription} query={searchQuery} />}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm text-ink/70">
          <span className="flex items-center gap-1">
            <Clock aria-hidden className="size-4 text-ink/50" />
            {tx.duration(totalTime)}
          </span>
          <span className={cn('font-medium', difficultyColor[recipe.difficulty])}>{tx.difficulty[recipe.difficulty]}</span>
          {!!recipe.averageRating && (
            <span className="flex items-center gap-1 font-medium text-ink">
              <Star aria-hidden className="size-4 fill-saffron text-saffron" />
              {recipe.averageRating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
