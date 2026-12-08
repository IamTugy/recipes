import { Injectable, Logger } from '@nestjs/common'
import { CookTogetherChange, CookTogetherStreamEvent } from '@recipes/contract'
import { CookTogetherEvents } from './cook-together.events'
import { CookTogetherService } from './cook-together.service'
import { CookTogetherView } from './cook-together.types'

// Cloudflare cuts a response that sends nothing for 100 s, and nginx in front of the API gives up after 180 s, so an
// idle stream says something well inside both.
export const PING_INTERVAL_MS = 20_000

export interface StreamSink {
  write: (chunk: string) => void
  end: () => void
}

export function formatEvent(event: CookTogetherStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`
}

// One viewer's live feed of one room. Starts with the room as it is now, then sends that viewer's view of the room
// after every change, in order, and `ended` (closing the feed) once the room is gone or they're no longer in it.
@Injectable()
export class CookTogetherStream {
  private readonly logger = new Logger(CookTogetherStream.name)

  constructor(
    private readonly events: CookTogetherEvents,
    private readonly service: CookTogetherService,
  ) {}

  async open({ code, userId, sink, pingIntervalMs = PING_INTERVAL_MS }: {
    code: string
    userId: string
    sink: StreamSink
    pingIntervalMs?: number
  }): Promise<() => void> {
    let closed = false
    // Changes are handled one at a time, so a slow read can't overtake a later one.
    let queue: Promise<void> = Promise.resolve()

    const send = ({ change, view }: { change: CookTogetherChange | null; view: CookTogetherView | null }) => {
      if (closed) return
      if (view) return sink.write(formatEvent({ type: 'room', change, room: view }))
      sink.write(formatEvent({ type: 'ended' }))
      close()
    }

    const refresh = (change: CookTogetherChange | null) => {
      queue = queue
        .then(async () => {
          if (closed) return
          send({ change, view: await this.service.viewFor(code, userId) })
        })
        .catch(err => this.logger.error(`Failed to push room ${code} to ${userId}`, err instanceof Error ? err.stack : err))
    }

    // Subscribed before the first read, so a change landing in between still gets pushed.
    const unsubscribe = await this.events.subscribe({ code, listener: refresh })
    const ping = setInterval(() => { if (!closed) sink.write(': ping\n\n') }, pingIntervalMs)

    function close() {
      if (closed) return
      closed = true
      clearInterval(ping)
      void unsubscribe()
      sink.end()
    }

    // An SSE comment straight away, so every proxy on the way passes the response on before the first event.
    sink.write(': connected\n\n')
    refresh(null)
    await queue
    return close
  }
}
