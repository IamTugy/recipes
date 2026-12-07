import { normalizeForSearch } from './normalizeForSearch'

// The shopping list grouped the way a supermarket is walked (docs/DESIGN.md §0, shopping): each item goes to the first
// aisle whose words appear in its name, in Hebrew or English; anything unknown goes to "other". Order is the walk.

export const AISLES = ['produce', 'dairy', 'meat', 'bakery', 'pantry', 'spices', 'frozen', 'other'] as const
export type Aisle = (typeof AISLES)[number]

const WORDS: Record<Exclude<Aisle, 'other'>, string[]> = {
  produce: [
    'עגבני', 'בצל', 'שום', 'פלפל', 'גזר', 'תפוח', 'תפוז', 'לימון', 'מלפפון', 'חסה', 'כרוב', 'תרד', 'פטרוזיליה', 'כוסברה',
    'שמיר', 'נענע', 'בזיליקום', 'קישוא', 'חציל', 'בטטה', 'תפוחי אדמה', 'תפו"א', 'פטריות', 'אבוקדו', 'בננה', 'ענבים',
    'תות', 'אגס', 'סלרי', 'כרישה', 'ג׳ינג׳ר', 'ג\'ינג\'ר', 'דלעת', 'ברוקולי', 'כרובית', 'צנונית', 'סלק', 'רימון', 'מנגו',
    'tomato', 'onion', 'garlic', 'pepper', 'carrot', 'apple', 'orange', 'lemon', 'lime', 'cucumber', 'lettuce', 'cabbage',
    'spinach', 'parsley', 'cilantro', 'coriander', 'dill', 'mint', 'basil', 'zucchini', 'eggplant', 'aubergine', 'potato',
    'mushroom', 'avocado', 'banana', 'grape', 'strawberr', 'pear', 'celery', 'leek', 'ginger', 'pumpkin', 'squash',
    'broccoli', 'cauliflower', 'radish', 'beet', 'pomegranate', 'mango', 'scallion',
  ],
  dairy: [
    'חלב', 'ביצ', 'גבינ', 'חמאה', 'שמנת', 'יוגורט', 'לבנה', 'קוטג', 'מוצרלה', 'פרמזן', 'פטה', 'ריקוטה', 'מסקרפונה',
    'milk', 'egg', 'cheese', 'butter', 'cream', 'yogurt', 'yoghurt', 'labneh', 'cottage', 'mozzarella', 'parmesan', 'feta',
    'ricotta', 'mascarpone',
  ],
  meat: [
    'עוף', 'חזה', 'פרגית', 'בקר', 'בשר', 'טחון', 'כבש', 'הודו', 'דג', 'סלמון', 'טונה', 'שרימפס', 'נקניק',
    'chicken', 'beef', 'meat', 'lamb', 'turkey', 'fish', 'salmon', 'tuna', 'shrimp', 'sausage', 'bacon', 'steak', 'mince',
  ],
  bakery: ['לחם', 'פית', 'לחמני', 'חלה', 'טורטיה', 'bread', 'pita', 'bun', 'challah', 'tortilla', 'baguette'],
  pantry: [
    'קמח', 'סוכר', 'אורז', 'פסטה', 'עדשים', 'חומוס', 'שעועית', 'שמן', 'חומץ', 'רסק', 'שימורים', 'טחינה', 'דבש', 'שמרים',
    'אבקת אפייה', 'סודה', 'קוואקר', 'שיבולת', 'אגוז', 'שקדים', 'צימוקים', 'שוקולד', 'קקאו', 'רוטב', 'ציר', 'קוסקוס', 'בורגול',
    'flour', 'sugar', 'rice', 'pasta', 'noodle', 'lentil', 'chickpea', 'bean', 'oil', 'vinegar', 'paste', 'canned', 'tahini',
    'honey', 'yeast', 'baking powder', 'baking soda', 'oats', 'nut', 'almond', 'raisin', 'chocolate', 'cocoa', 'sauce',
    'stock', 'broth', 'couscous', 'bulgur', 'crushed', 'מרוסק',
  ],
  spices: [
    'מלח', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'אורגנו', 'טימין', 'זעתר', 'זעאתר', 'הל טחון', 'מוסקט', 'ציפורן', 'בהרט', 'סומק',
    'וניל', 'צ׳ילי', 'צ\'ילי', 'עלי דפנה',
    'salt', 'paprika', 'cumin', 'turmeric', 'cinnamon', 'oregano', 'thyme', 'zaatar', 'za\'atar', 'cardamom', 'nutmeg',
    'clove', 'baharat', 'sumac', 'vanilla', 'chili', 'bay lea',
  ],
  frozen: ['קפוא', 'אפונה', 'frozen', 'peas', 'ice cream', 'גלידה'],
}

// Spices and frozen are checked before produce and pantry so "black pepper", "crushed tomatoes" and "frozen peas"
// land where they are bought, not where their main word would put them.
const ORDER_OF_CHECKS: Exclude<Aisle, 'other'>[] = ['frozen', 'spices', 'dairy', 'meat', 'bakery', 'pantry', 'produce']

const SPICE_PHRASES = ['black pepper', 'white pepper', 'פלפל שחור', 'פלפל לבן', 'פלפל חריף יבש']

export function aisleFor({ name }: { name: string }): Aisle {
  const text = normalizeForSearch(name)
  if (SPICE_PHRASES.some(phrase => text.includes(phrase))) return 'spices'
  return ORDER_OF_CHECKS.find(aisle => WORDS[aisle].some(word => text.includes(normalizeForSearch(word)))) ?? 'other'
}

/** Items grouped by aisle in walking order, empty aisles left out. */
export function groupByAisle<T extends { name: string }>({ items }: { items: T[] }): { aisle: Aisle; items: T[] }[] {
  return AISLES
    .map(aisle => ({ aisle, items: items.filter(item => aisleFor({ name: item.name }) === aisle) }))
    .filter(group => group.items.length > 0)
}
