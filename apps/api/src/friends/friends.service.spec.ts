import { Test } from '@nestjs/testing'
import { getModelToken } from '@nestjs/mongoose'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { FriendsService } from './friends.service'
import { Friendship } from './schemas/friendship.schema'
import { NotificationsService } from '../notifications/notifications.service'

const exec = <T>(value: T) => ({ exec: jest.fn().mockResolvedValue(value) })

describe('FriendsService', () => {
  const findOne = jest.fn()
  const findOneAndUpdate = jest.fn()
  const deleteOne = jest.fn()
  const find = jest.fn()
  const create = jest.fn()
  const model = { findOne, findOneAndUpdate, deleteOne, find, create }
  const notificationsService = { create: jest.fn(), remove: jest.fn() }

  beforeEach(() => jest.clearAllMocks())

  async function makeService() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: getModelToken(Friendship.name), useValue: model },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    }).compile()
    return moduleRef.get(FriendsService)
  }

  it('reads the status from either side of the pair', async () => {
    const service = await makeService()
    findOne.mockReturnValueOnce(exec(null))
    await expect(service.status({ userId: 'a', otherId: 'b' })).resolves.toBe('none')
    findOne.mockReturnValueOnce(exec({ requesterId: 'a', addresseeId: 'b', status: 'pending' }))
    await expect(service.status({ userId: 'a', otherId: 'b' })).resolves.toBe('requested')
    findOne.mockReturnValueOnce(exec({ requesterId: 'b', addresseeId: 'a', status: 'pending' }))
    await expect(service.status({ userId: 'a', otherId: 'b' })).resolves.toBe('incoming')
    findOne.mockReturnValueOnce(exec({ requesterId: 'b', addresseeId: 'a', status: 'accepted' }))
    await expect(service.status({ userId: 'a', otherId: 'b' })).resolves.toBe('friends')
  })

  it('a request waits for the other person and tells them', async () => {
    findOne.mockReturnValue(exec(null))
    const service = await makeService()
    await expect(service.request({ userId: 'a', otherId: 'b' })).resolves.toBe('requested')
    expect(create).toHaveBeenCalledWith({ requesterId: 'a', addresseeId: 'b', status: 'pending' })
    expect(notificationsService.create).toHaveBeenCalledWith('b', 'friend_request', 'a')
  })

  it('asking someone who already asked you accepts their request', async () => {
    findOne.mockReturnValue(exec({ requesterId: 'b', addresseeId: 'a', status: 'pending' }))
    findOneAndUpdate.mockReturnValue(exec({ requesterId: 'b' }))
    const service = await makeService()
    await expect(service.request({ userId: 'a', otherId: 'b' })).resolves.toBe('friends')
    expect(create).not.toHaveBeenCalled()
    expect(notificationsService.create).toHaveBeenCalledWith('b', 'friend_accepted', 'a')
  })

  it('asking twice changes nothing', async () => {
    findOne.mockReturnValue(exec({ requesterId: 'a', addresseeId: 'b', status: 'pending' }))
    const service = await makeService()
    await expect(service.request({ userId: 'a', otherId: 'b' })).resolves.toBe('requested')
    expect(create).not.toHaveBeenCalled()
    expect(notificationsService.create).not.toHaveBeenCalled()
  })

  it('you cannot befriend yourself', async () => {
    const service = await makeService()
    await expect(service.request({ userId: 'a', otherId: 'a' })).rejects.toThrow(BadRequestException)
  })

  it('accepting takes the request notification away and tells the asker', async () => {
    findOneAndUpdate.mockReturnValue(exec({ requesterId: 'b' }))
    const service = await makeService()
    await expect(service.accept({ userId: 'a', requesterId: 'b' })).resolves.toBe('friends')
    expect(findOneAndUpdate).toHaveBeenCalledWith({ requesterId: 'b', addresseeId: 'a', status: 'pending' }, { status: 'accepted' })
    expect(notificationsService.remove).toHaveBeenCalledWith({ userId: 'a', type: 'friend_request', actorId: 'b' })
    expect(notificationsService.create).toHaveBeenCalledWith('b', 'friend_accepted', 'a')
  })

  it('only a pending request to you can be accepted', async () => {
    findOneAndUpdate.mockReturnValue(exec(null))
    const service = await makeService()
    await expect(service.accept({ userId: 'a', requesterId: 'b' })).rejects.toThrow(NotFoundException)
    expect(notificationsService.create).not.toHaveBeenCalled()
  })

  it('removing deletes the pair either way and its request notifications', async () => {
    deleteOne.mockReturnValue(exec({}))
    const service = await makeService()
    await expect(service.remove({ userId: 'a', otherId: 'b' })).resolves.toBe('none')
    expect(deleteOne).toHaveBeenCalledWith({ $or: [{ requesterId: 'a', addresseeId: 'b' }, { requesterId: 'b', addresseeId: 'a' }] })
    expect(notificationsService.remove).toHaveBeenCalledWith({ userId: 'a', type: 'friend_request', actorId: 'b' })
    expect(notificationsService.remove).toHaveBeenCalledWith({ userId: 'b', type: 'friend_request', actorId: 'a' })
  })

  it('the overview splits friends, requests to you and requests you sent', async () => {
    find.mockReturnValue({ sort: () => exec([
      { requesterId: 'a', addresseeId: 'b', status: 'accepted' },
      { requesterId: 'c', addresseeId: 'a', status: 'accepted' },
      { requesterId: 'd', addresseeId: 'a', status: 'pending' },
      { requesterId: 'a', addresseeId: 'e', status: 'pending' },
    ]) })
    const service = await makeService()
    await expect(service.overview({ userId: 'a' })).resolves.toEqual({ friends: ['b', 'c'], incoming: ['d'], outgoing: ['e'] })
  })
})
