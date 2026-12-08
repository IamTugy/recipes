import { CookTogetherChange, cookTogetherStreamEventSchema } from '@recipes/contract'
import { CookTogetherStream, formatEvent } from './cook-together.stream'

// A bus that hands changes straight to the stream, and a sink that parses what the stream writes back into events.
function setup() {
  let listener: ((change: CookTogetherChange) => void) | undefined
  const unsubscribe = jest.fn(async () => undefined)
  const events = {
    subscribe: jest.fn(async ({ listener: l }: { listener: (change: CookTogetherChange) => void }) => {
      listener = l
      return unsubscribe
    }),
  }
  const viewFor = jest.fn()
  const chunks: string[] = []
  const end = jest.fn()
  const sink = { write: (chunk: string) => { chunks.push(chunk) }, end }
  const stream = new CookTogetherStream(events as any, { viewFor } as any)
  const open = stream.open.bind(stream)
  stream.open = async args => {
    const close = await open(args)
    opened.push(close)
    return close
  }
  const sent = () => chunks
    .filter(chunk => chunk.startsWith('data: '))
    .map(chunk => cookTogetherStreamEventSchema.parse(JSON.parse(chunk.slice('data: '.length))))
  const push = (change: CookTogetherChange) => listener!(change)
  return { stream, events, viewFor, chunks, end, sink, sent, push, unsubscribe }
}

const room = (revision: number, viewerId = 'guest') => ({
  code: 'ABC234', revision, recipeId: 'r1', recipeTitle: 'Lasagna', hostId: 'host', status: 'cooking',
  createdAt: '2026-12-08T10:00:00.000Z', participants: [], tasks: [], planSource: 'ai', viewerId,
  progress: {
    totalTasks: 0, doneTasks: 0, percent: 0, remainingMinutes: 0, etaAt: null, speedFactor: 1, perParticipant: [], taskEtaAt: {},
  },
})

// Every stream a test opens is closed after it, so no ping timer outlives the test.
const opened: (() => void)[] = []

// Lets the stream's queue of reads drain.
const settle = () => new Promise(resolve => setImmediate(resolve))

describe('CookTogetherStream', () => {
  afterEach(() => {
    opened.splice(0).forEach(close => close())
    jest.useRealTimers()
  })

  it('sends the room as it is now first, for this viewer', async () => {
    const t = setup()
    t.viewFor.mockResolvedValue(room(3))
    await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink })
    expect(t.viewFor).toHaveBeenCalledWith('ABC234', 'guest')
    expect(t.sent()).toEqual([{ type: 'room', change: null, room: room(3) }])
  })

  it('subscribes before reading, so a change made meanwhile is not lost', async () => {
    const t = setup()
    const order: string[] = []
    t.events.subscribe.mockImplementation(async () => { order.push('subscribe'); return t.unsubscribe })
    t.viewFor.mockImplementation(async () => { order.push('read'); return room(1) })
    await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink })
    expect(order).toEqual(['subscribe', 'read'])
  })

  it('pushes the fresh room after each change, in the order they happened', async () => {
    const t = setup()
    t.viewFor.mockResolvedValueOnce(room(1))
    await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink })
    // The first read is slow and the second fast: the stream still sends them in order.
    let releaseSlow: () => void = () => undefined
    t.viewFor
      .mockImplementationOnce(() => new Promise(resolve => { releaseSlow = () => resolve(room(2)) }))
      .mockResolvedValueOnce(room(3))
    t.push('task_claimed')
    t.push('task_started')
    await settle()
    releaseSlow()
    await settle()
    expect(t.sent()).toEqual([
      { type: 'room', change: null, room: room(1) },
      { type: 'room', change: 'task_claimed', room: room(2) },
      { type: 'room', change: 'task_started', room: room(3) },
    ])
  })

  it('sends ended and closes once the viewer is no longer in the room', async () => {
    const t = setup()
    t.viewFor.mockResolvedValueOnce(room(1)).mockResolvedValueOnce(null)
    await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink })
    t.push('cancelled')
    await settle()
    expect(t.sent().at(-1)).toEqual({ type: 'ended' })
    expect(t.end).toHaveBeenCalledTimes(1)
    expect(t.unsubscribe).toHaveBeenCalledTimes(1)
    t.push('joined')
    await settle()
    expect(t.viewFor).toHaveBeenCalledTimes(2)
  })

  it('keeps an idle stream alive with a comment every interval, and stops when closed', async () => {
    jest.useFakeTimers()
    const t = setup()
    t.viewFor.mockResolvedValue(room(1))
    const close = await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink, pingIntervalMs: 1000 })
    jest.advanceTimersByTime(2500)
    expect(t.chunks.filter(chunk => chunk === ': ping\n\n')).toHaveLength(2)
    close()
    jest.advanceTimersByTime(5000)
    expect(t.chunks.filter(chunk => chunk === ': ping\n\n')).toHaveLength(2)
    expect(t.unsubscribe).toHaveBeenCalledTimes(1)
    expect(t.end).toHaveBeenCalledTimes(1)
  })

  it('a client going away unsubscribes, and later changes read nothing', async () => {
    const t = setup()
    t.viewFor.mockResolvedValue(room(1))
    const close = await t.stream.open({ code: 'ABC234', userId: 'guest', sink: t.sink })
    close()
    close()
    t.push('joined')
    await settle()
    expect(t.viewFor).toHaveBeenCalledTimes(1)
    expect(t.unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('writes events in the server-sent events wire format', () => {
    expect(formatEvent({ type: 'ended' })).toBe('data: {"type":"ended"}\n\n')
  })
})
