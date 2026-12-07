// The shape of a RecipeCard while recipes load: photo, title, meta line.
export default function RecipeCardSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-3">
      <div className="aspect-4/3 rounded-3xl bg-tint/5" />
      <div className="flex flex-col gap-2 px-1">
        <div className="h-5 w-3/4 rounded-md bg-tint/5" />
        <div className="h-4 w-1/2 rounded-md bg-tint/5" />
      </div>
    </div>
  )
}
