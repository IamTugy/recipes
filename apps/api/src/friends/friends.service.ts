import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Friendship, FriendshipDocument } from './schemas/friendship.schema'
import { NotificationsService } from '../notifications/notifications.service'

// How the viewer stands with another person: nothing yet, asked and waiting, asked by them, or friends.
export type FriendStatus = 'none' | 'requested' | 'incoming' | 'friends'

// Friends, asked for and accepted the way Instagram does it: a request waits until the other person accepts it, and
// either of them can take it back at any time.
@Injectable()
export class FriendsService {
  constructor(
    @InjectModel(Friendship.name) private readonly friendshipModel: Model<FriendshipDocument>,
    private readonly notificationsService: NotificationsService,
  ) {}

  private between({ userId, otherId }: { userId: string; otherId: string }) {
    return this.friendshipModel
      .findOne({ $or: [{ requesterId: userId, addresseeId: otherId }, { requesterId: otherId, addresseeId: userId }] })
      .exec()
  }

  async status({ userId, otherId }: { userId: string; otherId: string }): Promise<FriendStatus> {
    const friendship = await this.between({ userId, otherId })
    if (!friendship) return 'none'
    if (friendship.status === 'accepted') return 'friends'
    return friendship.requesterId === userId ? 'requested' : 'incoming'
  }

  // Asks to be friends. Asking someone who already asked you accepts their request.
  async request({ userId, otherId }: { userId: string; otherId: string }): Promise<FriendStatus> {
    if (userId === otherId) throw new BadRequestException('Cannot befriend yourself')
    const current = await this.status({ userId, otherId })
    if (current === 'incoming') return this.accept({ userId, requesterId: otherId })
    if (current !== 'none') return current
    await this.friendshipModel.create({ requesterId: userId, addresseeId: otherId, status: 'pending' })
    await this.notificationsService.create(otherId, 'friend_request', userId)
    return 'requested'
  }

  async accept({ userId, requesterId }: { userId: string; requesterId: string }): Promise<FriendStatus> {
    const friendship = await this.friendshipModel
      .findOneAndUpdate({ requesterId, addresseeId: userId, status: 'pending' }, { status: 'accepted' })
      .exec()
    if (!friendship) throw new NotFoundException('No friend request from this person')
    await this.notificationsService.remove({ userId, type: 'friend_request', actorId: requesterId })
    await this.notificationsService.create(requesterId, 'friend_accepted', userId)
    return 'friends'
  }

  // Declines a request, takes back your own, or ends a friendship: whichever there is.
  async remove({ userId, otherId }: { userId: string; otherId: string }): Promise<FriendStatus> {
    await this.friendshipModel
      .deleteOne({ $or: [{ requesterId: userId, addresseeId: otherId }, { requesterId: otherId, addresseeId: userId }] })
      .exec()
    await this.notificationsService.remove({ userId, type: 'friend_request', actorId: otherId })
    await this.notificationsService.remove({ userId: otherId, type: 'friend_request', actorId: userId })
    return 'none'
  }

  // Everyone the user has to do with: friends, requests waiting on them, and requests they sent.
  async overview({ userId }: { userId: string }): Promise<{ friends: string[]; incoming: string[]; outgoing: string[] }> {
    const friendships = await this.friendshipModel
      .find({ $or: [{ requesterId: userId }, { addresseeId: userId }] })
      .sort({ updatedAt: -1 })
      .exec()
    const other = (f: Friendship) => (f.requesterId === userId ? f.addresseeId : f.requesterId)
    return {
      friends: friendships.filter(f => f.status === 'accepted').map(other),
      incoming: friendships.filter(f => f.status === 'pending' && f.addresseeId === userId).map(other),
      outgoing: friendships.filter(f => f.status === 'pending' && f.requesterId === userId).map(other),
    }
  }

  async friendIds({ userId }: { userId: string }): Promise<string[]> {
    return (await this.overview({ userId })).friends
  }
}
