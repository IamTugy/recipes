import { categoryEmoji } from '@/i18n'
import { resizedImage, type ImageWidth } from '@/lib/image'
import { cn } from '@/lib/utils'
import type { Recipe } from '@/types'
import SkeletonImage from './SkeletonImage'

// A recipe's photo at the width it is shown, or, when it has none, its category's emoji on a warm ground. Fills its
// parent; the parent sets the shape.
export default function RecipePhoto({ recipe, width, alt = '', className, loading = 'lazy', fetchPriority = 'auto' }: {
  recipe: Pick<Recipe, 'image' | 'category'>
  width: ImageWidth
  alt?: string
  className?: string
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'auto'
}) {
  if (recipe.image && isShownPhoto(recipe.image)) {
    return (
      <SkeletonImage
        src={resizedImage(recipe.image, width)}
        alt={alt}
        className={cn('size-full object-cover', className)}
        loading={loading}
        fetchPriority={fetchPriority}
      />
    )
  }
  return (
    <div aria-hidden className="flex size-full items-center justify-center bg-linear-to-br from-cobalt/15 via-surface to-surface">
      <span className="text-5xl opacity-70 phone:text-4xl">{categoryEmoji[recipe.category]}</span>
    </div>
  )
}

// Our own uploads (and same-origin files) only: older recipes point at third-party pages that no longer serve the image.
function isShownPhoto(url: string): boolean {
  return url.includes('assets.tugy.dev') || url.startsWith('/')
}
