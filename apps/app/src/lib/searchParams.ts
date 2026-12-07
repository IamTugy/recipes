// URL query strings stay plain `?q=soup&fav=1`, as the app has always written them and as shared links carry them:
// every value is a string, and the zod schema of each route gives it meaning. (The router's default would turn `1` into
// a number and write strings back quoted.)
export function parseSearch(search: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search))
}

export function stringifySearch(search: Record<string, unknown>): string {
  const params = new URLSearchParams(
    Object.entries(search).flatMap(([key, value]) => (typeof value === 'string' && value !== '' ? [[key, value]] : [])),
  )
  const query = params.toString()
  return query ? `?${query}` : ''
}
