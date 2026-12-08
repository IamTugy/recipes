import { differenceInCalendarDays } from 'date-fns'
import { sortBy } from 'remeda'

type Pickable = { id: string; image?: string | null }

// Home's "tonight" photo (docs/DESIGN.md §2): what the family planned for today, else one recipe with a photo picked
// for the day, the same one all day and a different one tomorrow.
export function pickTonight<R extends Pickable>({ recipes, plannedToday, now }: {
  recipes: R[]
  plannedToday: string[]
  now: Date
}): { recipe: R; planned: boolean } | null {
  const planned = plannedToday.map(id => recipes.find(recipe => recipe.id === id)).find(recipe => recipe !== undefined)
  if (planned) return { recipe: planned, planned: true }
  const withPhoto = sortBy(recipes.filter(recipe => recipe.image), recipe => recipe.id)
  if (withPhoto.length === 0) return null
  const day = differenceInCalendarDays(now, new Date(2026, 0, 1))
  return { recipe: withPhoto[((day % withPhoto.length) + withPhoto.length) % withPhoto.length], planned: false }
}
