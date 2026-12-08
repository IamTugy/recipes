import { describe, expect, it } from 'vitest'
import { pickTonight } from './tonight'

const recipes = [
  { id: 'a', image: 'https://assets.tugy.dev/a.jpg' },
  { id: 'b', image: null },
  { id: 'c', image: 'https://assets.tugy.dev/c.jpg' },
]

describe('pickTonight', () => {
  it("shows today's planned recipe first", () => {
    expect(pickTonight({ recipes, plannedToday: ['b'], now: new Date(2026, 11, 8, 18) })).toEqual({ recipe: recipes[1], planned: true })
  })

  it('picks a recipe with a photo, the same one all day and another the next day', () => {
    const morning = pickTonight({ recipes, plannedToday: [], now: new Date(2026, 11, 8, 7) })
    const evening = pickTonight({ recipes, plannedToday: [], now: new Date(2026, 11, 8, 22) })
    const tomorrow = pickTonight({ recipes, plannedToday: [], now: new Date(2026, 11, 9, 7) })
    expect(morning).toEqual(evening)
    expect(morning?.planned).toBe(false)
    expect(morning?.recipe.image).toBeTruthy()
    expect(tomorrow?.recipe.id).not.toBe(morning?.recipe.id)
  })

  it('skips a planned recipe that is no longer in the cookbook, and has nothing without photos', () => {
    expect(pickTonight({ recipes, plannedToday: ['gone'], now: new Date(2026, 11, 8) })?.planned).toBe(false)
    expect(pickTonight({ recipes: [{ id: 'x', image: null }], plannedToday: [], now: new Date(2026, 11, 8) })).toBeNull()
  })
})
