import type { ConfigService } from '@nestjs/config'
import { AppSignInService, challengeOf } from './app-sign-in.service'
import type { RedisService } from '../redis/redis.service'

const createSignInToken = jest.fn()
jest.mock('@clerk/backend', () => ({ createClerkClient: () => ({ signInTokens: { createSignInToken } }) }))

// A Redis fake with the two commands the service uses.
function fakeRedis() {
  const store = new Map<string, string>()
  const client = {
    set: jest.fn(async (key: string, value: string) => { store.set(key, value); return 'OK' }),
    getdel: jest.fn(async (key: string) => {
      const value = store.get(key) ?? null
      store.delete(key)
      return value
    }),
  }
  return { client, redis: { getClient: () => client } as unknown as RedisService }
}

describe('AppSignInService', () => {
  const config = { get: () => 'sk_test' } as unknown as ConfigService

  beforeEach(() => {
    jest.clearAllMocks()
    createSignInToken.mockResolvedValue({ token: 'tkt_1' })
  })

  it('computes the S256 challenge: base64url of the SHA-256', () => {
    // FIPS 180-2's test vector: SHA-256("abc").
    const sha256OfAbc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    expect(challengeOf({ verifier: 'abc' })).toBe(Buffer.from(sha256OfAbc, 'hex').toString('base64url'))
  })

  it('parks the ticket under the challenge for two minutes, and the verifier claims it once', async () => {
    const { client, redis } = fakeRedis()
    const service = new AppSignInService(config, redis)
    const verifier = 'v'.repeat(43)

    await expect(service.ticketFor({ userId: 'user_1', challenge: challengeOf({ verifier }) })).resolves.toEqual({ ticket: 'tkt_1' })
    expect(createSignInToken).toHaveBeenCalledWith({ userId: 'user_1', expiresInSeconds: 120 })
    expect(client.set).toHaveBeenCalledWith(`app-sign-in:${challengeOf({ verifier })}`, 'tkt_1', 'EX', 120)

    await expect(service.claim({ verifier })).resolves.toEqual({ ticket: 'tkt_1' })
    await expect(service.claim({ verifier })).resolves.toBeNull()
  })

  it('parks nothing without a challenge, and another verifier claims nothing', async () => {
    const { client, redis } = fakeRedis()
    const service = new AppSignInService(config, redis)

    await service.ticketFor({ userId: 'user_1' })
    expect(client.set).not.toHaveBeenCalled()
    await expect(service.claim({ verifier: 'x'.repeat(43) })).resolves.toBeNull()
  })
})
