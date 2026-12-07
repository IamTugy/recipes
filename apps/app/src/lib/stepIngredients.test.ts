import { describe, expect, it } from 'vitest'
import type { IngredientGroup } from '@/types'
import { ingredientsForStep } from './stepIngredients'

const ingredients: IngredientGroup[] = [
  {
    group: 'רוטב',
    items: [
      { amount: 3, unit: 'tbsp', name: 'שמן זית', nameEn: 'olive oil' },
      { amount: 1, unit: '', name: 'בצל', nameEn: 'onion' },
      { amount: 2, unit: '', name: 'פלפל אדום', nameEn: 'red pepper' },
      { amount: 4, unit: '', name: 'שיני שום', nameEn: 'garlic cloves' },
    ],
  },
  { items: [{ amount: 6, unit: '', name: 'ביצים', nameEn: 'eggs' }] },
]

const keys = (instructionHe: string, instructionEn?: string) =>
  ingredientsForStep({ instructionHe, instructionEn, ingredients }).map(({ key }) => key)

describe('ingredientsForStep', () => {
  it('finds Hebrew names with a prefix glued on', () => {
    expect(keys('מחממים את השמן ומטגנים את הבצל והשום')).toEqual(['0-0', '0-1', '0-3'])
  })

  it('finds English names, whole or by their main word', () => {
    expect(keys('', 'Fry the onion and the peppers in the oil')).toEqual(['0-0', '0-1', '0-2'])
  })

  it('does not match on a describing word alone', () => {
    expect(keys('מוסיפים עגבנייה אדומה')).toEqual([])
  })

  it('does not match a name inside another word', () => {
    expect(keys('', 'Season with pepperoncini-free salt')).toEqual([])
  })

  it('keys items by group and position', () => {
    expect(keys('שוברים את הביצים לתוך הרוטב')).toEqual(['1-0'])
  })
})
