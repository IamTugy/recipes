import { describe, expect, it } from 'vitest'
import { highestTimerNumber } from './useTimers'

describe('highestTimerNumber', () => {
  it('counts finished and paused timers, not only running ones', () => {
    expect(highestTimerNumber([{ id: 'timer-1' }, { id: 'timer-4' }, { id: 'timer-2' }])).toBe(4)
  })

  it('ignores ids that are not numbered and starts at 0', () => {
    expect(highestTimerNumber([{ id: 'custom' }])).toBe(0)
    expect(highestTimerNumber([])).toBe(0)
  })
})
