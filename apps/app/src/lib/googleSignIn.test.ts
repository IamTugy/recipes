import { describe, expect, it } from 'vitest'
import { clerkFailureReason, closedByPerson } from './googleSignIn'

describe('closedByPerson', () => {
  it('is the person closing the sheet only when the message says so', () => {
    expect(closedByPerson({ message: 'activity is cancelled by the user.' })).toBe(true)
    expect(closedByPerson({ message: '[16] Cancelled by user.' })).toBe(true)
    // What the emulator reported when the account screen was closed with Back.
    expect(closedByPerson({ message: 'GetCredentialCancellationException (TYPE_USER_CANCELED): [16] Cancelled by user.' })).toBe(true)
  })

  it('treats a refusal after the pick as a failure', () => {
    expect(closedByPerson({ message: '[16] Account reauth failed.' })).toBe(false)
    expect(closedByPerson({ message: 'GetCredentialCancellationException (TYPE_USER_CANCELED): [16] Account reauth failed.' })).toBe(false)
  })

  it('treats a cancellation without a message (apps up to 1.4.0) as a failure', () => {
    expect(closedByPerson({})).toBe(false)
  })
})

describe('clerkFailureReason', () => {
  it("reads Clerk's error code", () => {
    const error = { errors: [{ code: 'oauth_token_invalid', message: 'Invalid', longMessage: 'The Google token is invalid.' }] }
    expect(clerkFailureReason({ error })).toBe('Clerk oauth_token_invalid: The Google token is invalid.')
  })

  it('falls back to the error itself', () => {
    expect(clerkFailureReason({ error: new TypeError('Failed to fetch') })).toBe('TypeError: Failed to fetch')
    expect(clerkFailureReason({ error: 'boom' })).toBe('boom')
  })
})
