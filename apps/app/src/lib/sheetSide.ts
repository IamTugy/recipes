import { match } from 'ts-pattern'
import type { Lang } from '@/types'

// The sheet component takes physical sides; the app thinks in reading order. The start edge is on the right in
// Hebrew and on the left in English.
export function sheetSide({ edge, lang }: { edge: 'start' | 'end'; lang: Lang }): 'left' | 'right' {
  return match({ edge, lang })
    .with({ edge: 'start', lang: 'he' }, { edge: 'end', lang: 'en' }, () => 'right' as const)
    .with({ edge: 'start', lang: 'en' }, { edge: 'end', lang: 'he' }, () => 'left' as const)
    .exhaustive()
}
