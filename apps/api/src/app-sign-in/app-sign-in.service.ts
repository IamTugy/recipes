import { createHash } from 'node:crypto'
import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createClerkClient } from '@clerk/backend'
import type { AppSignInTicket } from '@recipes/contract'
import { RedisService } from '../redis/redis.service'

// How long the ticket works, and how long it waits for the app to claim it: the app redeems it within seconds of
// the browser handing it over.
const TICKET_SECONDS = 120

type SignInTokens = Pick<ReturnType<typeof createClerkClient>['signInTokens'], 'createSignInToken'>
type ParkedTickets = Pick<ReturnType<RedisService['getClient']>, 'set' | 'getdel'>

const parkedKey = ({ challenge }: { challenge: string }) => `app-sign-in:${challenge}`

// The S256 challenge of a PKCE verifier (RFC 7636): base64url of its SHA-256.
export const challengeOf = ({ verifier }: { verifier: string }) => createHash('sha256').update(verifier).digest('base64url')

@Injectable()
export class AppSignInService {
  private readonly signInTokens: SignInTokens
  private readonly parked: ParkedTickets

  constructor(config: ConfigService, redis: RedisService) {
    this.signInTokens = createClerkClient({ secretKey: config.get<string>('CLERK_SECRET_KEY')! }).signInTokens
    this.parked = redis.getClient()
  }

  // A ticket for the user. With the app's challenge it is also parked, for the app to claim if the browser never
  // opens the app's link.
  async ticketFor({ userId, challenge }: { userId: string; challenge?: string }): Promise<AppSignInTicket> {
    const { token } = await this.signInTokens.createSignInToken({ userId, expiresInSeconds: TICKET_SECONDS })
    if (challenge) await this.parked.set(parkedKey({ challenge }), token, 'EX', TICKET_SECONDS)
    return { ticket: token }
  }

  // The ticket parked for this verifier's challenge, once: null when there is none (not signed in yet, or claimed).
  async claim({ verifier }: { verifier: string }): Promise<AppSignInTicket | null> {
    const ticket = await this.parked.getdel(parkedKey({ challenge: challengeOf({ verifier }) }))
    return ticket ? { ticket } : null
  }
}
