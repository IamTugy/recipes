import { Controller, Delete, Get, Param, Post, Req } from '@nestjs/common'
import { Request } from 'express'
import { FriendsService } from './friends.service'
import { UsersService } from '../users/users.service'

type Authed = Request & { userId: string }

@Controller('friends')
export class FriendsController {
  constructor(
    private readonly friendsService: FriendsService,
    private readonly usersService: UsersService,
  ) {}

  // Friends, requests waiting on you and requests you sent, each with a name and a photo.
  @Get()
  async overview(@Req() req: Authed) {
    const { friends, incoming, outgoing } = await this.friendsService.overview({ userId: req.userId })
    const profiles = await this.usersService.profilesByIds([...friends, ...incoming, ...outgoing])
    const person = (userId: string) => ({ userId, name: profiles[userId]?.name ?? null, imageUrl: profiles[userId]?.imageUrl ?? null })
    return { friends: friends.map(person), incoming: incoming.map(person), outgoing: outgoing.map(person) }
  }

  @Get(':userId/status')
  async status(@Param('userId') userId: string, @Req() req: Authed) {
    return { status: await this.friendsService.status({ userId: req.userId, otherId: userId }) }
  }

  @Post(':userId')
  async request(@Param('userId') userId: string, @Req() req: Authed) {
    return { status: await this.friendsService.request({ userId: req.userId, otherId: userId }) }
  }

  @Post(':userId/accept')
  async accept(@Param('userId') userId: string, @Req() req: Authed) {
    return { status: await this.friendsService.accept({ userId: req.userId, requesterId: userId }) }
  }

  @Delete(':userId')
  async remove(@Param('userId') userId: string, @Req() req: Authed) {
    return { status: await this.friendsService.remove({ userId: req.userId, otherId: userId }) }
  }
}
