import { match } from 'ts-pattern'

interface AvatarProps {
  name: string
  imageUrl: string | null
  size?: 'sm' | 'md' | 'lg'
}

// Clerk-hosted profile photos, not our own R2 assets - no resize proxy
// needed, Clerk already serves these pre-sized. Falls back to an initial
// on a neutral circle when there's no photo on file.
export default function Avatar({ name, imageUrl, size = 'sm' }: AvatarProps) {
  const dimension = match(size)
    .with('sm', () => 'size-6 text-xs')
    .with('md', () => 'size-12 text-lg')
    .with('lg', () => 'size-20 text-3xl')
    .exhaustive()
  if (imageUrl) {
    return <img src={imageUrl} alt="" className={`${dimension} shrink-0 rounded-full object-cover`} />
  }
  return (
    <span className={`${dimension} flex shrink-0 items-center justify-center rounded-full bg-amber/15 font-serif font-semibold text-amber`}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
