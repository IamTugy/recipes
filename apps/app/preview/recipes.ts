import type { RecipeInput } from '@recipes/contract'

// Sample recipes for `pnpm dev:preview`: enough variety (categories, kosher types, groups, timers, tips) that every
// screen has something real to lay out in Hebrew and English.

type Sample = Omit<RecipeInput, 'image'> & { slug: string; hue: number; averageRating: number; ratingCount: number }

const samples: Sample[] = [
  {
    slug: 'shakshuka',
    hue: 8,
    title: 'Shakshuka',
    titleHe: 'שקשוקה',
    category: 'breakfast',
    tags: ['ביצים', 'מחבת אחת'],
    tagsEn: ['eggs', 'one pan'],
    cuisine: 'Israeli',
    description: 'ביצים עלומות ברוטב עגבניות חריף עם פלפלים, כמון ופפריקה מעושנת.',
    descriptionEn: 'Eggs poached in a spicy tomato sauce with peppers, cumin and smoked paprika.',
    prepTime: 10,
    cookTime: 25,
    servings: 4,
    difficulty: 'easy',
    kosherType: 'parve',
    averageRating: 4.8,
    ratingCount: 32,
    ingredients: [
      {
        group: 'רוטב',
        groupEn: 'Sauce',
        items: [
          { amount: 3, unit: 'tbsp', name: 'שמן זית', nameEn: 'olive oil' },
          { amount: 1, name: 'בצל', nameEn: 'onion', note: 'קצוץ', noteEn: 'chopped' },
          { amount: 2, name: 'פלפל אדום', nameEn: 'red pepper' },
          { amount: 4, name: 'שיני שום', nameEn: 'garlic cloves' },
          { amount: 800, unit: 'g', name: 'עגבניות מרוסקות', nameEn: 'crushed tomatoes' },
          { amount: 1, unit: 'tsp', name: 'כמון', nameEn: 'cumin' },
        ],
      },
      { group: 'הגשה', groupEn: 'To serve', items: [{ amount: 6, name: 'ביצים', nameEn: 'eggs' }, { name: 'פטרוזיליה', nameEn: 'parsley' }] },
    ],
    steps: [
      {
        items: [
          { instruction: 'מחממים שמן במחבת רחבה ומטגנים את הבצל והפלפל עד שמתרככים.', instructionEn: 'Heat the oil in a wide pan and fry the onion and pepper until soft.', timerMinutes: 8 },
          { instruction: 'מוסיפים שום ותבלינים ומערבבים דקה.', instructionEn: 'Add the garlic and spices and stir for a minute.' },
          { instruction: 'מוסיפים עגבניות ומבשלים עד שהרוטב מסמיך.', instructionEn: 'Add the tomatoes and simmer until the sauce thickens.', timerMinutes: 12, tip: 'רוטב סמיך מחזיק את הביצים במקום.', tipEn: 'A thick sauce holds the eggs in place.' },
          { instruction: 'יוצרים גומות, שוברים לתוכן ביצים, מכסים ומבשלים עד שהחלבון מתייצב.', instructionEn: 'Make wells, crack in the eggs, cover and cook until the whites set.', timerMinutes: 6 },
        ],
      },
    ],
    tips: ['מגישים עם חלה טרייה.'],
    tipsEn: ['Serve with fresh challah.'],
  },
  {
    slug: 'challah',
    hue: 36,
    title: 'Six-strand challah',
    titleHe: 'חלה קלועה בשש',
    category: 'bread',
    tags: ['שבת', 'אפייה'],
    tagsEn: ['shabbat', 'baking'],
    description: 'חלה רכה ומתוקה במידה, קלועה בשש רצועות.',
    descriptionEn: 'A soft, lightly sweet challah braided from six strands.',
    prepTime: 30,
    cookTime: 35,
    servings: 10,
    difficulty: 'medium',
    kosherType: 'parve',
    averageRating: 4.6,
    ratingCount: 18,
    ingredients: [
      {
        items: [
          { amount: 1, unit: 'kg', name: 'קמח לבן', nameEn: 'white flour' },
          { amount: 20, unit: 'g', name: 'שמרים טריים', nameEn: 'fresh yeast' },
          { amount: 0.5, unit: 'cup', name: 'סוכר', nameEn: 'sugar' },
          { amount: 2, name: 'ביצים', nameEn: 'eggs' },
          { amount: 0.5, unit: 'cup', name: 'שמן', nameEn: 'oil' },
          { amount: 1.5, unit: 'cup', name: 'מים פושרים', nameEn: 'warm water' },
        ],
      },
    ],
    steps: [
      { title: 'בצק', titleEn: 'Dough', items: [{ instruction: 'לשים את כל החומרים לבצק חלק.', instructionEn: 'Knead everything into a smooth dough.', timerMinutes: 10 }, { instruction: 'מתפיחים עד הכפלה.', instructionEn: 'Let it rise until doubled.', timerMinutes: 60 }] },
      { title: 'קליעה ואפייה', titleEn: 'Braid and bake', items: [{ instruction: 'מחלקים לשש רצועות וקולעים.', instructionEn: 'Divide into six strands and braid.' }, { instruction: 'אופים ב-180 מעלות עד הזהבה.', instructionEn: 'Bake at 180°C until golden.', timerMinutes: 30 }] },
    ],
  },
  {
    slug: 'lentil-soup',
    hue: 28,
    title: 'Red lentil soup',
    titleHe: 'מרק עדשים כתומות',
    category: 'soup',
    tags: ['טבעוני', 'חורף'],
    tagsEn: ['vegan', 'winter'],
    description: 'מרק סמיך ומחמם עם לימון וכמון.',
    descriptionEn: 'A thick, warming soup with lemon and cumin.',
    prepTime: 10,
    cookTime: 30,
    servings: 6,
    difficulty: 'easy',
    kosherType: 'parve',
    averageRating: 4.4,
    ratingCount: 9,
    ingredients: [{ items: [{ amount: 2, unit: 'cup', name: 'עדשים כתומות', nameEn: 'red lentils' }, { amount: 1, name: 'גזר', nameEn: 'carrot' }, { amount: 1, name: 'לימון', nameEn: 'lemon' }] }],
    steps: [{ items: [{ instruction: 'מבשלים הכל יחד עד שהעדשים מתפרקות.', instructionEn: 'Simmer everything until the lentils fall apart.', timerMinutes: 25 }, { instruction: 'טוחנים ומתבלים בלימון.', instructionEn: 'Blend and season with lemon.' }] }],
  },
  {
    slug: 'schnitzel',
    hue: 44,
    title: 'Crispy schnitzel',
    titleHe: 'שניצל פריך',
    category: 'dinner',
    tags: ['עוף', 'ילדים'],
    tagsEn: ['chicken', 'kids'],
    description: 'חזה עוף בציפוי פירורי לחם ושומשום.',
    descriptionEn: 'Chicken breast in a breadcrumb and sesame crust.',
    prepTime: 20,
    cookTime: 15,
    servings: 4,
    difficulty: 'easy',
    kosherType: 'meat',
    averageRating: 4.9,
    ratingCount: 51,
    ingredients: [{ items: [{ amount: 600, unit: 'g', name: 'חזה עוף', nameEn: 'chicken breast' }, { amount: 2, name: 'ביצים', nameEn: 'eggs' }, { amount: 1.5, unit: 'cup', name: 'פירורי לחם', nameEn: 'breadcrumbs' }] }],
    steps: [{ items: [{ instruction: 'מרדדים את החזה לעובי אחיד.', instructionEn: 'Pound the breast to an even thickness.' }, { instruction: 'טובלים בביצה ובפירורים ומטגנים.', instructionEn: 'Dip in egg and crumbs, then fry.', timerMinutes: 4 }] }],
  },
  {
    slug: 'malabi',
    hue: 340,
    title: 'Malabi with rose syrup',
    titleHe: 'מלבי עם סירופ ורדים',
    category: 'dessert',
    tags: ['קינוח', 'בלי אפייה'],
    tagsEn: ['dessert', 'no bake'],
    description: 'פודינג חלב עדין עם סירופ ורדים ובוטנים.',
    descriptionEn: 'A delicate milk pudding with rose syrup and peanuts.',
    prepTime: 15,
    cookTime: 10,
    servings: 6,
    difficulty: 'easy',
    kosherType: 'dairy',
    averageRating: 4.7,
    ratingCount: 22,
    ingredients: [{ items: [{ amount: 1, unit: 'l', name: 'חלב', nameEn: 'milk' }, { amount: 0.5, unit: 'cup', name: 'קורנפלור', nameEn: 'cornstarch' }, { amount: 0.5, unit: 'cup', name: 'סוכר', nameEn: 'sugar' }] }],
    steps: [{ items: [{ instruction: 'מבשלים חלב, סוכר וקורנפלור תוך ערבוב עד שמסמיך.', instructionEn: 'Cook the milk, sugar and cornstarch, stirring, until thick.', timerMinutes: 8 }, { instruction: 'יוצקים לכוסות ומקררים.', instructionEn: 'Pour into glasses and chill.', timerMinutes: 120 }] }],
  },
  {
    slug: 'fattoush',
    hue: 100,
    title: 'Fattoush',
    titleHe: 'פטוש',
    category: 'salad',
    tags: ['סלט', 'קיץ'],
    tagsEn: ['salad', 'summer'],
    description: 'סלט ירקות עם פיתה קלויה וסומק.',
    descriptionEn: 'Chopped vegetables with toasted pita and sumac.',
    prepTime: 20,
    cookTime: 5,
    servings: 4,
    difficulty: 'easy',
    kosherType: 'parve',
    averageRating: 4.3,
    ratingCount: 7,
    ingredients: [{ items: [{ amount: 2, name: 'פיתות', nameEn: 'pitas' }, { amount: 3, name: 'עגבניות', nameEn: 'tomatoes' }, { amount: 1, unit: 'tbsp', name: 'סומק', nameEn: 'sumac' }] }],
    steps: [{ items: [{ instruction: 'קולים את הפיתות וחותכים הכל.', instructionEn: 'Toast the pitas and chop everything.' }] }],
  },
  {
    slug: 'sabich',
    hue: 270,
    title: 'Sabich',
    titleHe: 'סביח',
    category: 'lunch',
    tags: ['חציל', 'פיתה'],
    tagsEn: ['eggplant', 'pita'],
    description: 'פיתה עם חציל מטוגן, ביצה, טחינה ועמבה.',
    descriptionEn: 'Pita with fried eggplant, egg, tahini and amba.',
    prepTime: 15,
    cookTime: 20,
    servings: 2,
    difficulty: 'medium',
    kosherType: 'parve',
    averageRating: 4.5,
    ratingCount: 14,
    ingredients: [{ items: [{ amount: 1, name: 'חציל', nameEn: 'eggplant' }, { amount: 2, name: 'ביצים קשות', nameEn: 'hard-boiled eggs' }, { amount: 2, name: 'פיתות', nameEn: 'pitas' }] }],
    steps: [{ items: [{ instruction: 'מטגנים פרוסות חציל עד הזהבה.', instructionEn: 'Fry the eggplant slices until golden.', timerMinutes: 10 }] }],
  },
  {
    slug: 'tahini-cookies',
    hue: 30,
    title: 'Tahini cookies',
    titleHe: 'עוגיות טחינה',
    category: 'snack',
    tags: ['עוגיות'],
    tagsEn: ['cookies'],
    description: 'עוגיות פריכות שנמסות בפה, שלושה מרכיבים.',
    descriptionEn: 'Crumbly melt-in-your-mouth cookies from three ingredients.',
    prepTime: 10,
    cookTime: 12,
    servings: 24,
    difficulty: 'easy',
    kosherType: 'parve',
    averageRating: 4.2,
    ratingCount: 11,
    ingredients: [{ items: [{ amount: 1, unit: 'cup', name: 'טחינה גולמית', nameEn: 'raw tahini' }, { amount: 1, unit: 'cup', name: 'סוכר', nameEn: 'sugar' }, { amount: 2, unit: 'cup', name: 'קמח', nameEn: 'flour' }] }],
    steps: [{ items: [{ instruction: 'מערבבים, יוצרים כדורים ואופים.', instructionEn: 'Mix, roll into balls and bake.', timerMinutes: 12 }] }],
  },
]

// A warm plate on a coloured cloth, so the preview has photos without shipping any.
export function placeholderPhoto({ hue }: { hue: number }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
  <defs><radialGradient id="g" cx="50%" cy="45%" r="70%">
    <stop offset="0" stop-color="hsl(${hue} 70% 62%)"/><stop offset="1" stop-color="hsl(${hue} 45% 28%)"/>
  </radialGradient></defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <circle cx="400" cy="300" r="190" fill="hsl(40 30% 94%)" opacity=".92"/>
  <circle cx="400" cy="300" r="140" fill="hsl(${hue} 65% 48%)"/>
  <circle cx="360" cy="270" r="28" fill="hsl(${hue + 20} 80% 70%)" opacity=".8"/>
  <circle cx="450" cy="330" r="20" fill="hsl(${hue + 60} 50% 40%)" opacity=".7"/>
</svg>`
}

// Every sample shows a drawn plate: the preview carries no photos, so a design is never judged on a generated dish.
const photoFor = ({ hue }: { hue: number }) => `/preview-photos/${hue}.svg`

// Two of Noa's own: one never published (a draft), one published with newer changes (the owner's draft on top).
const ownDrafts: Record<string, { status: 'draft' | 'published'; currentRevision: number; publishedRevision: number | null; title?: string; titleHe?: string }> = {
  sabich: { status: 'draft', currentRevision: 1, publishedRevision: null },
  schnitzel: { status: 'draft', currentRevision: 2, publishedRevision: 1, title: 'Crispy schnitzel with lemon', titleHe: 'שניצל פריך עם לימון' },
}

export const previewRecipes = samples.map(({ slug, hue, ...recipe }, index) => ({
  ...recipe,
  id: slug,
  image: photoFor({ hue }),
  viewCount: 40 + index * 13,
  cookCount: 5 + index,
  createdAt: new Date(Date.UTC(2026, 10, 30 - index)).toISOString(),
  ownerId: index % 3 === 0 ? 'user_preview' : `user_${index}`,
  ownerName: index % 3 === 0 ? 'Noa Cohen' : 'Avi Levi',
  status: 'published' as const,
  // Published, as live recipes are: the recipe page shows favourites, ratings and reviews only on published content.
  currentRevision: 1,
  publishedRevision: 1 as number | null,
})).map(recipe => ({ ...recipe, ...ownDrafts[recipe.id] }))

// A recipe's revisions as the API lists them: the published one carries what everyone sees.
export function previewRevisions({ id }: { id: string }) {
  const recipe = previewRecipes.find(r => r.id === id)
  const sample = samples.find(r => r.slug === id)
  if (!recipe || !sample || recipe.currentRevision === 1) return []
  return [
    { id: `${id}-r2`, revisionNumber: 2, authorId: recipe.ownerId, snapshot: { title: recipe.title, titleHe: recipe.titleHe }, published: false, publishedAt: '2026-12-07T10:00:00Z' },
    { id: `${id}-r1`, revisionNumber: 1, authorId: recipe.ownerId, snapshot: { title: sample.title, titleHe: sample.titleHe }, published: true, publishedAt: '2026-11-20T10:00:00Z' },
  ]
}
