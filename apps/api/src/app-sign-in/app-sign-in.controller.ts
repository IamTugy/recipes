import { Body, Controller, HttpCode, NotFoundException, Post, Req } from '@nestjs/common'
import { Request } from 'express'
import {
  appSignInClaimSchema,
  appSignInTicketRequestSchema,
  appSignInTicketSchema,
  type AppSignInClaim,
  type AppSignInTicket,
  type AppSignInTicketRequest,
} from '@recipes/contract'
import { AppSignInService } from './app-sign-in.service'
import { ActivityLogService } from '../activity-log/activity-log.service'
import { Public } from '../auth/public.decorator'
import { ZodValidationPipe } from '../common/zod-validation.pipe'

// Sign-in for the Android app: the website's /app-sign-in page, opened by the app in a Custom Tab, asks for a ticket
// once the user is signed in and sends it to the app; the app can also claim it here with its PKCE verifier.
@Controller('auth')
export class AppSignInController {
  constructor(
    private readonly appSignIn: AppSignInService,
    private readonly activityLog: ActivityLogService,
  ) {}

  @Post('app-ticket')
  async ticket(
    @Req() req: Request & { userId: string },
    @Body(new ZodValidationPipe(appSignInTicketRequestSchema)) body: AppSignInTicketRequest = {},
  ): Promise<AppSignInTicket> {
    const ticket = appSignInTicketSchema.parse(await this.appSignIn.ticketFor({ userId: req.userId, challenge: body.challenge }))
    await this.activityLog.record(req.userId, undefined, 'app_signed_in')
    return ticket
  }

  // Public: the app isn't signed in yet. Only the holder of the verifier gets the ticket, and only once.
  @Public()
  @Post('app-ticket/claim')
  @HttpCode(200)
  async claim(@Body(new ZodValidationPipe(appSignInClaimSchema)) body: AppSignInClaim): Promise<AppSignInTicket> {
    const ticket = await this.appSignIn.claim({ verifier: body.verifier })
    if (!ticket) throw new NotFoundException('No sign-in waiting for this app')
    return appSignInTicketSchema.parse(ticket)
  }
}
