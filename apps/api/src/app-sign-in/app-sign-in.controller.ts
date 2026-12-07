import { Controller, Post, Req } from '@nestjs/common'
import { Request } from 'express'
import { appSignInTicketSchema, type AppSignInTicket } from '@recipes/contract'
import { AppSignInService } from './app-sign-in.service'
import { ActivityLogService } from '../activity-log/activity-log.service'

// The website's /app-sign-in page calls this once the user is signed in, then sends the ticket to the Android app.
@Controller('auth')
export class AppSignInController {
  constructor(
    private readonly appSignIn: AppSignInService,
    private readonly activityLog: ActivityLogService,
  ) {}

  @Post('app-ticket')
  async ticket(@Req() req: Request & { userId: string }): Promise<AppSignInTicket> {
    const ticket = appSignInTicketSchema.parse(await this.appSignIn.ticketFor({ userId: req.userId }))
    await this.activityLog.record(req.userId, undefined, 'app_signed_in')
    return ticket
  }
}
