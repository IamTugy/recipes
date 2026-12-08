import { describe, expect, it } from 'vitest'
import { appAuthLink, appPathFromLink, appReturnLink, appSignInPath, appSignInSearch, appSignInUrl, ticketFromLink } from './nativeApp'

describe('ticketFromLink', () => {
  it('reads the ticket from the link the website sends back', () => {
    expect(ticketFromLink({ link: appAuthLink({ ticket: 'tkt_a+b/c' }) })).toBe('tkt_a+b/c')
  })

  it('ignores other links and links without a ticket', () => {
    expect(ticketFromLink({ link: 'https://recipes.tugy.dev/recipes/x' })).toBeNull()
    expect(ticketFromLink({ link: 'dev.tugy.recipes://auth?ticket=' })).toBeNull()
    expect(ticketFromLink({ link: 'dev.tugy.recipes://other?ticket=x' })).toBeNull()
  })
})

describe('appPathFromLink', () => {
  it('opens a shared recipe link at its path', () => {
    expect(appPathFromLink({ link: 'https://recipes.tugy.dev/recipes/shakshuka?servings=4' })).toBe('/recipes/shakshuka?servings=4')
  })

  it('ignores other sites, other pages and sign-in links', () => {
    expect(appPathFromLink({ link: 'https://example.com/recipes/shakshuka' })).toBeNull()
    expect(appPathFromLink({ link: 'https://recipes.tugy.dev/app-sign-in' })).toBeNull()
    expect(appPathFromLink({ link: 'dev.tugy.recipes://auth?ticket=abc' })).toBeNull()
    expect(appPathFromLink({ link: 'not a url' })).toBeNull()
  })
})

describe('appReturnLink', () => {
  it('opens the asking app by package, and its ticket reads back from the link Android delivers', () => {
    const link = appReturnLink({ ticket: 'tkt_a+b', app: 'dev.tugy.recipes.beta' })
    expect(link).toBe('intent://auth?ticket=tkt_a%2Bb#Intent;scheme=dev.tugy.recipes;package=dev.tugy.recipes.beta;end')
    expect(ticketFromLink({ link: 'dev.tugy.recipes://auth?ticket=tkt_a%2Bb' })).toBe('tkt_a+b')
  })

  it('ends on the plain app link in an Auth Tab, which waits for exactly that', () => {
    expect(appReturnLink({ ticket: 'tkt_1', app: 'dev.tugy.recipes', tab: 'auth' })).toBe('dev.tugy.recipes://auth?ticket=tkt_1')
  })

  it('falls back to the plain app link when no app is named', () => {
    expect(appReturnLink({ ticket: 'tkt_1' })).toBe('dev.tugy.recipes://auth?ticket=tkt_1')
  })
})

describe('appSignInSearch', () => {
  const challenge = 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0'

  it('round-trips the URL the app opens', () => {
    const url = new URL(appSignInUrl({ origin: 'https://recipes.tugy.dev', challenge, app: 'dev.tugy.recipes', lang: 'he' }))
    expect(url.pathname).toBe('/app-sign-in')
    expect(appSignInSearch.parse(Object.fromEntries(url.searchParams))).toEqual({ challenge, app: 'dev.tugy.recipes', lang: 'he' })
  })

  it('keeps the Auth Tab mark through Clerk', () => {
    const url = new URL(appSignInUrl({ origin: 'https://recipes.tugy.dev', challenge, app: 'dev.tugy.recipes', lang: 'en', tab: 'auth' }))
    expect(appSignInSearch.parse(Object.fromEntries(url.searchParams)).tab).toBe('auth')
  })

  it('drops an unknown app or a malformed challenge instead of failing the page', () => {
    expect(appSignInSearch.parse({ challenge: 'short', app: 'com.evil.app', lang: 'fr' })).toEqual({ challenge: undefined, app: undefined, lang: undefined })
    expect(appSignInSearch.parse({})).toEqual({})
  })
})

describe('appSignInPath', () => {
  const challenge = 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0'

  it('keeps the challenge, app and language for Clerk to come back to', () => {
    expect(appSignInPath({ challenge, app: 'dev.tugy.recipes', lang: 'he' })).toBe(`/app-sign-in?challenge=${challenge}&app=dev.tugy.recipes&lang=he`)
  })

  it('is the bare page for an app that sent neither (1.2.0)', () => {
    expect(appSignInPath({})).toBe('/app-sign-in')
    expect(appSignInPath({ challenge: undefined, app: 'dev.tugy.recipes' })).toBe('/app-sign-in?app=dev.tugy.recipes')
  })
})
