import { describe, expect, it } from 'vitest'
import { appAuthLink, appPathFromLink, ticketFromLink } from './nativeApp'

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
