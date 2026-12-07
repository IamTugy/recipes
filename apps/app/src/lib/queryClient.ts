import { QueryClient } from '@tanstack/react-query'

// One client for the app. Recipes change rarely while a screen is open, so data counts as fresh for a minute; a failed
// read retries once (a phone dropping between cell towers), a failed write never does.
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, retry: 1 },
      mutations: { retry: 0 },
    },
  })
}
