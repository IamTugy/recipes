import type { TimerState } from '@/types'

// The OS alarm for one running timer: a notification scheduled for the moment it reaches zero.
export interface TimerAlarm {
  id: number
  endsAt: number
  label: string
}

// Android notification ids are 32-bit ints; a timer's id is a string. Same string, same id (FNV-1a).
export function alarmId({ timerId }: { timerId: string }): number {
  let hash = 0x811c9dc5
  for (const char of timerId) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  return hash & 0x7fffffff
}

// What to change so the scheduled alarms match the timers: schedule each running timer that ends in the future and
// isn't scheduled for that moment yet, cancel every alarm whose timer stopped, finished, moved or went away.
export function planTimerAlarms({ timers, scheduled, now }: {
  timers: TimerState[]
  scheduled: TimerAlarm[]
  now: number
}): { schedule: TimerAlarm[]; cancel: number[] } {
  const wanted = timers.flatMap(timer => timer.running && !timer.done && timer.endsAt && timer.endsAt > now
    ? [{ id: alarmId({ timerId: timer.id }), endsAt: timer.endsAt, label: timer.label }]
    : [])
  const key = (alarm: TimerAlarm) => `${alarm.id}@${alarm.endsAt}`
  const wantedKeys = new Set(wanted.map(key))
  const scheduledKeys = new Set(scheduled.map(key))
  return {
    schedule: wanted.filter(alarm => !scheduledKeys.has(key(alarm))),
    cancel: scheduled.filter(alarm => !wantedKeys.has(key(alarm))).map(alarm => alarm.id),
  }
}
