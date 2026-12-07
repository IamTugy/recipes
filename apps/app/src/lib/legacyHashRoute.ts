// The app used hash URLs (`/#/recipes/abc`) until it moved to path URLs. Links in shared messages, bookmarks and the
// installed app's history still carry them, so on start a hash route at the root becomes the matching path. Only the
// app's own first segments are lifted: Clerk keeps its sign-in steps in the hash too (`#/factor-one`).
const APP_SEGMENTS = [
  'recipes',
  'collections',
  'feature-requests',
  'my-recipes',
  'submissions',
  'jobs',
  'meal-plan',
  'chef',
  'following',
  'people',
  'leaderboard',
  'cook-history',
  'dev',
]

const LEGACY_HASH = new RegExp(`^#(/(?:(?:${APP_SEGMENTS.join('|')})(?:[/?].*)?)?(?:\\?.*)?)$`)

export function liftLegacyHashRoute({ pathname, search, hash }: { pathname: string; search: string; hash: string }): string | null {
  if (pathname !== '/') return null
  const match = LEGACY_HASH.exec(hash)
  const route = match?.[1]
  if (route === undefined) return null
  // The real query (`?share=` from a share link) is kept alongside the route's own.
  const [path = '/', routeQuery = ''] = route.split(/\?(.*)/s)
  const query = [search.replace(/^\?/, ''), routeQuery].filter(Boolean).join('&')
  return query ? `${path}?${query}` : path
}
