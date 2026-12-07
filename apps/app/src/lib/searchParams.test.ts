import { describe, expect, test } from 'vitest'
import { parseSearch, stringifySearch } from './searchParams'

describe('search params', () => {
  test('values read as strings, numbers included', () => {
    expect(parseSearch('?q=soup&fav=1&findings=0,2')).toEqual({ q: 'soup', fav: '1', findings: '0,2' })
  })

  test('written back plain, without empty or missing values', () => {
    expect(stringifySearch({ q: 'מרק עוף', fav: '1', tag: undefined, sort: '' })).toBe('?q=%D7%9E%D7%A8%D7%A7+%D7%A2%D7%95%D7%A3&fav=1')
    expect(stringifySearch({})).toBe('')
  })

  test('a round trip keeps every value', () => {
    const search = { url: 'https://example.com/a?b=c&d=e', text: 'a & b' }
    expect(parseSearch(stringifySearch(search))).toEqual(search)
  })
})
