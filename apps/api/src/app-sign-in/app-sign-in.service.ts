import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createClerkClient } from '@clerk/backend'
import type { AppSignInTicket } from '@recipes/contract'

// How long the ticket works: the app redeems it within seconds of the browser handing it over.
const TICKET_SECONDS = 120

type SignInTokens = Pick<ReturnType<typeof createClerkClient>['signInTokens'], 'createSignInToken'>

@Injectable()
export class AppSignInService {
  private readonly signInTokens: SignInTokens

  constructor(config: ConfigService) {
    this.signInTokens = createClerkClient({ secretKey: config.get<string>('CLERK_SECRET_KEY')! }).signInTokens
  }

  async ticketFor({ userId }: { userId: string }): Promise<AppSignInTicket> {
    const { token } = await this.signInTokens.createSignInToken({ userId, expiresInSeconds: TICKET_SECONDS })
    return { ticket: token }
  }
}
