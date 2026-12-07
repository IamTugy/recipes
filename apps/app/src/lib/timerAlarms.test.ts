import { describe, expect, it } from 'vitest'
import type { TimerState } from '@/types'
import { alarmId, planTimerAlarms } from './timerAlarms'

const now = Date.UTC(2026, 11, 7, 12, 0, 0)
const timer = (fields: Partial<TimerState>): TimerState => ({
  id: 't1', label: 'Rice', totalSeconds: 600, remainingSeconds: 600, running: true, done: false,
  recipeId: 'r', stepIndex: 0, endsAt: now + 600_000, ...fields,
})

describe('alarmId', () => {
  it('gives the same positive 31-bit id for the same timer', () => {
    expect(alarmId({ timerId: 'abc' })).toBe(alarmId({ timerId: 'abc' }))
    expect(alarmId({ timerId: 'abc' })).not.toBe(alarmId({ timerId: 'abd' }))
    expect(alarmId({ timerId: 'abc' })).toBeGreaterThanOrEqual(0)
    expect(alarmId({ timerId: 'abc' })).toBeLessThanOrEqual(0x7fffffff)
  })
})

describe('planTimerAlarms', () => {
  it('schedules a running timer once', () => {
    const first = planTimerAlarms({ timers: [timer({})], scheduled: [], now })
    expect(first).toEqual({ schedule: [{ id: alarmId({ timerId: 't1' }), endsAt: now + 600_000, label: 'Rice' }], cancel: [] })
    expect(planTimerAlarms({ timers: [timer({})], scheduled: first.schedule, now })).toEqual({ schedule: [], cancel: [] })
  })

  it('cancels the alarm when the timer pauses, finishes or is removed', () => {
    const scheduled = planTimerAlarms({ timers: [timer({})], scheduled: [], now }).schedule
    const id = alarmId({ timerId: 't1' })
    expect(planTimerAlarms({ timers: [timer({ running: false })], scheduled, now }).cancel).toEqual([id])
    expect(planTimerAlarms({ timers: [timer({ done: true })], scheduled, now }).cancel).toEqual([id])
    expect(planTimerAlarms({ timers: [], scheduled, now }).cancel).toEqual([id])
  })

  it('moves the alarm when the end time changes (resumed after a pause)', () => {
    const scheduled = planTimerAlarms({ timers: [timer({})], scheduled: [], now }).schedule
    const plan = planTimerAlarms({ timers: [timer({ endsAt: now + 900_000 })], scheduled, now })
    expect(plan.cancel).toEqual([alarmId({ timerId: 't1' })])
    expect(plan.schedule.map(a => a.endsAt)).toEqual([now + 900_000])
  })

  it('skips a timer whose end is already past', () => {
    expect(planTimerAlarms({ timers: [timer({ endsAt: now - 1 })], scheduled: [], now }).schedule).toEqual([])
  })
})
