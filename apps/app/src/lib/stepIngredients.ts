import type { IngredientGroup, IngredientItem } from '@/types'
import { normalizeForSearch } from './normalizeForSearch'

// Which ingredients a cooking step uses (docs/DESIGN.md §0, cooking mode): a step shows only those, with their
// amounts, so nobody scrolls back to the list with wet hands. Matched by name in the step's own text, in Hebrew and in
// English. Hebrew glues "ה", "ו", "ב", "ל", "מ", "ש", "כ" to the front of a word ("הבצל", "בשמן"), so up to two of those
// may precede a name.

const WORDS_THAT_DESCRIBE = new Set([
  'red', 'green', 'yellow', 'white', 'black', 'fresh', 'large', 'small', 'big', 'chopped', 'ground', 'dried', 'whole',
  'אדום', 'אדומה', 'ירוק', 'ירוקה', 'צהוב', 'לבן', 'לבנה', 'שחור', 'טרי', 'טרייה', 'גדול', 'גדולה', 'קטן', 'קטנה',
  'קצוץ', 'קצוצה', 'טחון', 'טחונה', 'מיובש', 'מיובשת', 'שלם', 'שלמה', 'שיני',
  // How it's kept or what form it's in: "cold butter", "food colouring", "raw marzipan" are found by their noun.
  'cold', 'soft', 'softened', 'melted', 'raw', 'food', 'powdered',
  'קר', 'קרה', 'רך', 'רכה', 'מומס', 'מומסת', 'גולמי', 'גולמית', 'מאכל',
])

// The part of a name after a comma or in brackets says how to prepare it ("butter, cut into cubes",
// "marzipan (50% almonds)"): matching on those words would tie the item to any step that cuts or melts something.
const nameOnly = (name: string) => name.split(/[,(]/)[0] ?? name

const HEBREW_PREFIXES = '[והבלמשכ]{0,2}'
const BEFORE = '(?:^|[\\s,.;:()"\'\\-־/])'

// A plural ending may follow ("peppers", "ביצים"), then the word ends.
const AFTER = '(?:s|es|ים|ות)?(?=$|[^\\p{L}])'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function mentions({ text, name }: { text: string; name: string }): boolean {
  const haystack = normalizeForSearch(text)
  const words = normalizeForSearch(nameOnly(name)).split(/\s+/).filter(Boolean)
  if (words.length === 0) return false
  const phrase = words.join(' ')
  const keys = [phrase, ...words.filter(word => word.length >= 3 && !WORDS_THAT_DESCRIBE.has(word))]
  return keys.some(key => new RegExp(`${BEFORE}${HEBREW_PREFIXES}${escape(key)}${AFTER}`, 'u').test(haystack))
}

export type StepIngredient = { key: string; item: IngredientItem }

/** The ingredients one step mentions, in recipe order, keyed `group-item` like the cooking checklist. */
export function ingredientsForStep({ instructionHe, instructionEn, ingredients }: {
  instructionHe: string
  instructionEn?: string
  ingredients: IngredientGroup[]
}): StepIngredient[] {
  return ingredients.flatMap((group, gi) => group.items.flatMap((item, ii) => {
    const used = mentions({ text: instructionHe, name: item.name })
      || (!!instructionEn && !!item.nameEn && mentions({ text: instructionEn, name: item.nameEn }))
    return used ? [{ key: `${gi}-${ii}`, item }] : []
  }))
}
