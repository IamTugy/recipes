import { describe, expect, test } from 'vitest'
import { liftLegacyHashRoute } from './legacyHashRoute'

const at = (hash: string, search = '', pathname = '/') => liftLegacyHashRoute({ pathname, search, hash })

describe('liftLegacyHashRoute', () => {
  test('an old hash link becomes the same path', () => {
    expect(at('#/recipes/abc')).toBe('/recipes/abc')
    expect(at('#/recipes/abc?rev=r1')).toBe('/recipes/abc?rev=r1')
    expect(at('#/my-recipes?tab=jobs')).toBe('/my-recipes?tab=jobs')
    expect(at('#/')).toBe('/')
    expect(at('#/?q=soup')).toBe('/?q=soup')
  })

  test('the real query is kept', () => {
    expect(at('#/recipes/import', '?url=https%3A%2F%2Fexample.com')).toBe('/recipes/import?url=https%3A%2F%2Fexample.com')
  })

  test("Clerk's sign-in steps and plain anchors stay in the hash", () => {
    expect(at('#/factor-one')).toBeNull()
    expect(at('#/sso-callback?x=1')).toBeNull()
    expect(at('#/recipesque')).toBeNull()
    expect(at('#ingredients')).toBeNull()
    expect(at('')).toBeNull()
  })

  test('only at the root, where hash links always pointed', () => {
    expect(at('#/recipes/abc', '', '/recipes/xyz')).toBeNull()
  })
})
