import { times } from 'remeda'
import { Skeleton } from '@/components/ui/skeleton'

// Placeholders shaped like what is loading, so the layout doesn't jump when it arrives.

export function RecipeCardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="aspect-4/3 w-full rounded-2xl bg-tint/6" />
      <Skeleton className="h-6 w-3/4 rounded-lg bg-tint/6" />
      <Skeleton className="h-4 w-1/2 rounded-lg bg-tint/6" />
    </div>
  )
}

export function RecipeGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-busy className="grid grid-cols-1 gap-6 tablet:grid-cols-2 roomy:grid-cols-3">
      {times(count, index => (
        <RecipeCardSkeleton key={index} />
      ))}
    </div>
  )
}

export function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-3 py-2" aria-hidden>
      <Skeleton className="size-12 shrink-0 rounded-xl bg-tint/6" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3 rounded-lg bg-tint/6" />
        <Skeleton className="h-3 w-1/3 rounded-lg bg-tint/6" />
      </div>
    </div>
  )
}
