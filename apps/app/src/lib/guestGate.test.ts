import { describe, expect, it } from 'vitest'
import { guestGateFor } from './guestGate'

describe('guestGateFor', () => {
  it('lets a guest open the kitchen, a recipe, the shopping list and Me', () => {
    for (const route of ['/', '/recipes/$id', '/shopping', '/me']) expect(guestGateFor({ route })).toBeNull()
  })

  it('asks a guest to sign in for adding, AI, editing and people', () => {
    expect(guestGateFor({ route: '/recipes/new' })).toBe('add')
    expect(guestGateFor({ route: '/recipes/import' })).toBe('add')
    expect(guestGateFor({ route: '/recipes/generate' })).toBe('ai')
    expect(guestGateFor({ route: '/recipes/$id/edit' })).toBe('edit')
    expect(guestGateFor({ route: '/people' })).toBe('social')
  })

  it("keeps every other screen (a person's own, or one added later) closed", () => {
    for (const route of ['/my-recipes', '/meal-plan', '/collections', '/cook-history', '/a-new-screen']) {
      expect(guestGateFor({ route })).toBe('personal')
    }
  })
})
