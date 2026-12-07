import { Module } from '@nestjs/common'
import { ActivityLogModule } from '../activity-log/activity-log.module'
import { AppSignInController } from './app-sign-in.controller'
import { AppSignInService } from './app-sign-in.service'

@Module({
  imports: [ActivityLogModule],
  providers: [AppSignInService],
  controllers: [AppSignInController],
})
export class AppSignInModule {}
