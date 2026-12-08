import { describe, expect, it } from 'vitest'
import { canonicalUnit, heUnit } from './i18n'

describe('Hebrew units', () => {
  it('names drops and stalks in Hebrew, singular and plural', () => {
    expect(heUnit('drops', 1)).toBe('טיפה')
    expect(heUnit('drops', 2)).toBe('טיפות')
    expect(heUnit('stalks', 3)).toBe('גבעולים')
  })

  it('reads a spelled-out Hebrew unit back to its code', () => {
    expect(canonicalUnit('יחידות')).toBe('pcs')
    expect(canonicalUnit('טיפות')).toBe('drops')
  })
})
