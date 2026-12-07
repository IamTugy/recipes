import { describe, expect, it } from 'vitest'
import { appAuthLink, ticketFromLink } from './nativeApp'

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
