import { match, P } from 'ts-pattern'
import type { AccountReason } from '@/hooks/useAccountGate'

// What a guest may open, by route: the kitchen, a recipe, the shopping list and Me. Every other screen is someone's
// own (or makes something), so a guest gets the sign-in in its place, with the reason.
export function guestGateFor({ route }: { route: string | undefined }): AccountReason | null {
  return match(route)
    .with(P.nullish, '/', '/recipes/$id', '/shopping', '/me', '/dev/catalogue', () => null)
    .with('/recipes/new', '/recipes/new/blank', '/recipes/import', () => 'add' as const)
    .with('/recipes/generate', () => 'ai' as const)
    .with('/recipes/$id/edit', () => 'edit' as const)
    .with('/chef/$userId', '/following', '/people', '/leaderboard', () => 'social' as const)
    .otherwise(() => 'personal' as const) // no-smell: every other route is a person's own screen; new ones start closed
}
