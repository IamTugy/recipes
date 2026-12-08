import RedisMock from 'ioredis-mock'
import { CookTogetherChange } from '@recipes/contract'
import { CookTogetherEvents } from './cook-together.events'
import { RedisService } from '../redis/redis.service'

// Each replica has its own Redis connections; ioredis-mock instances of one host share their data and channels, like
// two API pods talking to the same Redis.
const made: CookTogetherEvents[] = []

function replica(host: string) {
  const client = new RedisMock({ host })
  return bus(client)
}

function bus(client: InstanceType<typeof RedisMock>) {
  const events = new CookTogetherEvents(new RedisService(client as any), client.duplicate() as any)
  made.push(events)
  return events
}

function nextChange(events: CookTogetherEvents, code: string) {
  return new Promise<CookTogetherChange>(resolve => {
    void events.subscribe({ code, listener: resolve })
  })
}

describe('CookTogetherEvents', () => {
  afterEach(async () => {
    await Promise.all(made.splice(0).map(events => events.onModuleDestroy()))
  })

  it('delivers a change published on one replica to a listener on another', async () => {
    const a = replica('replicas-1')
    const b = replica('replicas-1')
    const received = nextChange(b, 'ABC234')
    await b.subscribe({ code: 'ABC234', listener: () => undefined })
    await a.publish({ code: 'ABC234', change: 'task_completed' })
    await expect(received).resolves.toBe('task_completed')
  })

  it('only delivers changes of the room listened to', async () => {
    const events = replica('replicas-2')
    const listener = jest.fn()
    await events.subscribe({ code: 'ROOM22', listener })
    const other = nextChange(events, 'ROOM33')
    await events.subscribe({ code: 'ROOM33', listener: () => undefined })
    await events.publish({ code: 'ROOM33', change: 'joined' })
    await other
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops delivering once unsubscribed, and keeps the channel for the other listeners', async () => {
    const events = replica('replicas-3')
    const gone = jest.fn()
    const unsubscribe = await events.subscribe({ code: 'ROOM44', listener: gone })
    const stays = nextChange(events, 'ROOM44')
    await events.subscribe({ code: 'ROOM44', listener: () => undefined })
    await unsubscribe()
    await events.publish({ code: 'ROOM44', change: 'left' })
    await expect(stays).resolves.toBe('left')
    expect(gone).not.toHaveBeenCalled()
  })

  it('ignores a message that is not a known change', async () => {
    const client = new RedisMock({ host: 'replicas-4' })
    const events = bus(client)
    const listener = jest.fn()
    await events.subscribe({ code: 'ROOM55', listener })
    const known = nextChange(events, 'ROOM55')
    await events.subscribe({ code: 'ROOM55', listener: () => undefined })
    await client.publish('cook-together-events:ROOM55', 'something-else')
    await events.publish({ code: 'ROOM55', change: 'resplit' })
    await known
    expect(listener.mock.calls).toEqual([['resplit']])
  })

  it('publish never throws, so a Redis hiccup cannot fail the write that caused it', async () => {
    const client = new RedisMock({ host: 'replicas-5' })
    client.publish = jest.fn().mockRejectedValue(new Error('down'))
    const events = bus(client)
    await expect(events.publish({ code: 'ROOM66', change: 'joined' })).resolves.toBeUndefined()
  })
})
