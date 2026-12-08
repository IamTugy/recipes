import type { Lang } from '@/types'

// A recipe's cuisine is free text, mostly English ("French") from imports and AI. Show the common ones in the
// reader's language; anything else as written.
const HEBREW_BY_ENGLISH: Record<string, string> = {
  american: 'אמריקאי',
  asian: 'אסייתי',
  ashkenazi: 'אשכנזי',
  brazilian: 'ברזילאי',
  british: 'בריטי',
  chinese: 'סיני',
  ethiopian: 'אתיופי',
  french: 'צרפתי',
  georgian: 'גאורגי',
  german: 'גרמני',
  greek: 'יווני',
  indian: 'הודי',
  iraqi: 'עיראקי',
  israeli: 'ישראלי',
  italian: 'איטלקי',
  japanese: 'יפני',
  jewish: 'יהודי',
  korean: 'קוריאני',
  lebanese: 'לבנוני',
  mediterranean: 'ים תיכוני',
  mexican: 'מקסיקני',
  'middle eastern': 'מזרח תיכוני',
  moroccan: 'מרוקאי',
  persian: 'פרסי',
  spanish: 'ספרדי',
  thai: 'תאילנדי',
  turkish: 'טורקי',
  vietnamese: 'וייטנאמי',
  yemenite: 'תימני',
}

const ENGLISH_BY_HEBREW: Record<string, string> = Object.fromEntries(
  Object.entries(HEBREW_BY_ENGLISH).map(([english, hebrew]) => [hebrew, english.replace(/\b\p{L}/gu, c => c.toUpperCase())]),
)

export function cuisineName({ cuisine, lang }: { cuisine: string; lang: Lang }): string {
  const key = cuisine.trim()
  return lang === 'he' ? HEBREW_BY_ENGLISH[key.toLowerCase()] ?? key : ENGLISH_BY_HEBREW[key] ?? key
}
