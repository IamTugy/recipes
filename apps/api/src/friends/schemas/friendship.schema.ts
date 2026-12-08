import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document } from 'mongoose'

export type FriendshipStatus = 'pending' | 'accepted'
export type FriendshipDocument = Friendship & Document

// Two people who see each other's cooking. One asks (requesterId), the other accepts (addresseeId); until then the
// request is pending. One document per pair, whichever way it was asked.
@Schema({ timestamps: true })
export class Friendship {
  @Prop({ required: true, index: true })
  requesterId!: string

  @Prop({ required: true, index: true })
  addresseeId!: string

  @Prop({ required: true, enum: ['pending', 'accepted'], default: 'pending' })
  status!: FriendshipStatus
}

export const FriendshipSchema = SchemaFactory.createForClass(Friendship)
FriendshipSchema.index({ requesterId: 1, addresseeId: 1 }, { unique: true })
