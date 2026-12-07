import { Link } from '@tanstack/react-router'
import { Users } from 'lucide-react'
import { useFollowingFeed } from '../hooks/useRecipes'
import { useFavorites } from '../hooks/useFavorites'
import { useLanguage } from '../hooks/useLanguage'
import RecipeCard from './RecipeCard'
import RecipeCardSkeleton from './RecipeCardSkeleton'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import { buttonVariants } from './ui/button'
import { recipeGridClass } from './recipeGrid'
import { t } from '../i18n'

// New recipes from the cooks you follow, in the same grid as Home.
export default function FollowingFeedPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { recipes, loading } = useFollowingFeed()
  const { favoriteSlugs, toggle: toggleFavorite } = useFavorites()

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:px-8 roomy:pt-24">
      <PageHeader title={tx.followingFeed} subtitle={tx.followingFeedSubtitle} />

      {loading ? (
        <div className={recipeGridClass}>
          {Array.from({ length: 6 }, (_, i) => <RecipeCardSkeleton key={i} />)}
        </div>
      ) : recipes.length === 0 ? (
        <EmptyState
          icon={<Users aria-hidden />}
          title={tx.followingFeed}
          description={tx.noRecipesFromFollowedChefsYet}
          action={<Link to="/people" className={buttonVariants({ size: 'touch' })}><Users aria-hidden />{tx.findPeople}</Link>}
        />
      ) : (
        <div className={recipeGridClass}>
          {recipes.map((r, i) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              index={i}
              searchQuery=""
              isFavorite={favoriteSlugs.has(r.id)}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  )
}
