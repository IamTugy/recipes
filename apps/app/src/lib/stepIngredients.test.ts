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

  it('ignores how an item is prepared or kept', () => {
    const tart: IngredientGroup[] = [{
      items: [
        { amount: 140, unit: 'g', name: 'חמאה קרה, חתוכה לקוביות', nameEn: 'cold butter, cut into cubes' },
        { amount: 120, unit: 'g', name: 'מרציפן גולמי 50% שקדים, חתוך לקוביות', nameEn: 'raw marzipan (50% almonds), cut into cubes' },
        { amount: 2, unit: 'drops', name: 'צבע מאכל סגול', nameEn: 'purple food coloring' },
      ],
    }]
    const step = ingredientsForStep({
      instructionHe: 'מכניסים את החומרים היבשים והחמאה הקרה למעבד מזון',
      instructionEn: 'Put the dry ingredients and the cold butter, cut into cubes, in a food processor',
      ingredients: tart,
    })
    expect(step.map(({ key }) => key)).toEqual(['0-0'])
  })
})
