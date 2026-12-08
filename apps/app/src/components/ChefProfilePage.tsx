import { getRouteApi } from '@tanstack/react-router'
import { BookOpen } from 'lucide-react'
import { useChefProfile } from '../hooks/useRecipes'
import { useFavorites } from '../hooks/useFavorites'
import { useLanguage } from '../hooks/useLanguage'
import RecipeCard from './RecipeCard'
import RecipeCardSkeleton from './RecipeCardSkeleton'
import Avatar from './Avatar'
import { EmptyState } from './EmptyState'
import { FollowButton } from './social/FollowButton'
import { FriendButton } from './social/FriendButton'
import { recipeGridClass } from './recipeGrid'
import { t } from '../i18n'

const route = getRouteApi('/shell/chef/$userId')

// A cook's page: their photo, name, recipe and follower counts, a follow button, then their published recipes.
export default function ChefProfilePage() {
  const { userId } = route.useParams()
  const { lang } = useLanguage()
  const tx = t[lang]
  const { name, imageUrl, recipes, followerCount, loading } = useChefProfile(userId)
  const { favoriteSlugs, toggle: toggleFavorite } = useFavorites()
  const displayName = name ?? tx.chef

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-8 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:px-8 roomy:pt-24">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={displayName} imageUrl={imageUrl} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="truncate font-display text-3xl leading-tight font-bold text-ink">{displayName}</h1>
          <p className="text-base text-ink/70">
            {loading ? tx.loading : `${recipes.length} ${tx.publishedRecipes} · ${tx.followers(followerCount)}`}
          </p>
        </div>
        {!loading && (
          <div className="flex gap-2 phone:w-full">
            <FriendButton userId={userId} className="phone:flex-1" />
            <FollowButton userId={userId} className="phone:flex-1 phone:justify-center" />
          </div>
        )}
      </header>

      {loading ? (
        <div className={recipeGridClass}>
          {Array.from({ length: 6 }, (_, i) => <RecipeCardSkeleton key={i} />)}
        </div>
      ) : recipes.length === 0 ? (
        <EmptyState icon={<BookOpen aria-hidden />} title={displayName} description={tx.noPublishedRecipesYet} />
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
