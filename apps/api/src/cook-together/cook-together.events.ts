import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import type Redis from 'ioredis'
import { CookTogetherChange, cookTogetherChangeSchema } from '@recipes/contract'
import { RedisService } from '../redis/redis.service'

// A Redis connection in subscriber mode can't run other commands, so the bus gets its own.
export const COOK_TOGETHER_SUBSCRIBER = 'COOK_TOGETHER_SUBSCRIBER'

const CHANNEL_PREFIX = 'cook-together-events:'

export type CookTogetherListener = (change: CookTogetherChange) => void

// Tells every API replica that a room changed, over Redis pub/sub: whichever replica handled the write publishes, and
// each replica hands the change to the streams it holds open for that room. Only the kind of change travels; a stream
// reads the room itself, so every viewer gets their own view of the latest state.
@Injectable()
export class CookTogetherEvents implements OnModuleDestroy {
  private readonly logger = new Logger(CookTogetherEvents.name)
  private readonly channels = new Map<string, { listeners: Set<CookTogetherListener>; ready: Promise<unknown> }>()

  constructor(
    private readonly redis: RedisService,
    @Inject(COOK_TOGETHER_SUBSCRIBER) private readonly subscriber: Redis,
  ) {
    this.subscriber.on('message', (channel: string, message: string) => this.dispatch({ channel, message }))
  }

  // Never throws: a missed push only delays the others until their next resync, it must not fail the write.
  async publish({ code, change }: { code: string; change: CookTogetherChange }): Promise<void> {
    try {
      await this.redis.getClient().publish(`${CHANNEL_PREFIX}${code}`, change)
    } catch (err) {
      this.logger.error(`Failed to publish ${change} for room ${code}`, err instanceof Error ? err.stack : err)
    }
  }

  // Resolves once Redis confirmed the subscription, so no change made after it can be missed. Returns the unsubscribe.
  async subscribe({ code, listener }: { code: string; listener: CookTogetherListener }): Promise<() => Promise<void>> {
    const channel = `${CHANNEL_PREFIX}${code}`
    let entry = this.channels.get(channel)
    if (!entry) {
      entry = { listeners: new Set(), ready: this.subscriber.subscribe(channel) }
      this.channels.set(channel, entry)
    }
    const current = entry
    current.listeners.add(listener)
    await current.ready
    return async () => {
      current.listeners.delete(listener)
      if (current.listeners.size > 0 || this.channels.get(channel) !== current) return
      this.channels.delete(channel)
      await this.subscriber.unsubscribe(channel).catch(err => {
        this.logger.error(`Failed to unsubscribe from ${channel}`, err instanceof Error ? err.stack : err)
      })
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.channels.clear()
    await this.subscriber.quit().catch(() => undefined)
  }

  private dispatch({ channel, message }: { channel: string; message: string }): void {
    const parsed = cookTogetherChangeSchema.safeParse(message)
    if (!parsed.success) return
    for (const listener of this.channels.get(channel)?.listeners ?? []) listener(parsed.data)
  }
}
