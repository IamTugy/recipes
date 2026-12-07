import { describe, expect, it } from 'vitest'
import { aisleFor, groupByAisle } from './aisles'

describe('aisleFor', () => {
  it.each([
    ['עגבניות שרי', 'produce'],
    ['ביצים', 'dairy'],
    ['חזה עוף', 'meat'],
    ['פיתות', 'bakery'],
    ['שמן זית', 'pantry'],
    ['כמון', 'spices'],
    ['crushed tomatoes', 'pantry'],
    ['עגבניות מרוסקות', 'pantry'],
    ['black pepper', 'spices'],
    ['red pepper', 'produce'],
    ['frozen peas', 'frozen'],
    ['dragon fruit', 'other'],
  ])('%s goes to %s', (name, aisle) => {
    expect(aisleFor({ name })).toBe(aisle)
  })
})

describe('groupByAisle', () => {
  it('orders aisles as the shop is walked and drops empty ones', () => {
    const groups = groupByAisle({ items: [{ name: 'כמון' }, { name: 'בצל' }, { name: 'ביצים' }] })
    expect(groups.map(group => group.aisle)).toEqual(['produce', 'dairy', 'spices'])
  })
})
