import { describe, expect, it } from 'vitest'
import { cuisineName } from './cuisine'

describe('cuisineName', () => {
  it('shows a known English cuisine in Hebrew', () => {
    expect(cuisineName({ cuisine: 'French', lang: 'he' })).toBe('צרפתי')
    expect(cuisineName({ cuisine: 'middle eastern', lang: 'he' })).toBe('מזרח תיכוני')
  })

  it('shows a known Hebrew cuisine in English', () => {
    expect(cuisineName({ cuisine: 'ים תיכוני', lang: 'en' })).toBe('Mediterranean')
  })

  it('keeps an unknown cuisine as written', () => {
    expect(cuisineName({ cuisine: 'Nordic', lang: 'he' })).toBe('Nordic')
    expect(cuisineName({ cuisine: 'French', lang: 'en' })).toBe('French')
  })
})
