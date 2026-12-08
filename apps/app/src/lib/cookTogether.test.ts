import { describe, expect, it } from 'vitest'
import { isNewerRoom } from './cookTogether'
import { testRoom } from './cookTogetherTestRoom'

describe('isNewerRoom', () => {
  it('drops an older snapshot of the room on screen, keeps the same or a newer one', () => {
    const current = testRoom({ revision: 5 })
    expect(isNewerRoom({ current, next: testRoom({ revision: 4 }) })).toBe(false)
    expect(isNewerRoom({ current, next: testRoom({ revision: 5 }) })).toBe(true)
    expect(isNewerRoom({ current, next: testRoom({ revision: 6 }) })).toBe(true)
  })

  it('always takes another room, the first room, or leaving the room', () => {
    expect(isNewerRoom({ current: testRoom({ revision: 5 }), next: testRoom({ revision: 1, code: 'XYZ789' }) })).toBe(true)
    expect(isNewerRoom({ current: null, next: testRoom() })).toBe(true)
    expect(isNewerRoom({ current: testRoom(), next: null })).toBe(true)
  })
})
