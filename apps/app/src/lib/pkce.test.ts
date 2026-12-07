import { describe, expect, it } from 'vitest'
import { appSignInChallengeSchema, appSignInVerifierSchema } from '@recipes/contract'
import { challengeOf, createPkcePair } from './pkce'

describe('pkce', () => {
  it('computes the S256 challenge as base64url of the SHA-256', async () => {
    // FIPS 180-2's test vector: SHA-256("abc") = ba7816bf…f20015ad.
    await expect(challengeOf({ verifier: 'abc' })).resolves.toBe('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0')
  })

  it('makes a pair the API accepts, with the challenge of its verifier', async () => {
    const { verifier, challenge } = await createPkcePair()
    expect(appSignInVerifierSchema.safeParse(verifier).success).toBe(true)
    expect(appSignInChallengeSchema.safeParse(challenge).success).toBe(true)
    await expect(challengeOf({ verifier })).resolves.toBe(challenge)
  })
})
