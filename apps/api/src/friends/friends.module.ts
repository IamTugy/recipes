import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Friendship, FriendshipSchema } from './schemas/friendship.schema'
import { FriendsService } from './friends.service'
import { FriendsController } from './friends.controller'
import { NotificationsModule } from '../notifications/notifications.module'
import { UsersModule } from '../users/users.module'

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Friendship.name, schema: FriendshipSchema }]),
    NotificationsModule,
    UsersModule,
  ],
  providers: [FriendsService],
  controllers: [FriendsController],
  exports: [FriendsService],
})
export class FriendsModule {}
