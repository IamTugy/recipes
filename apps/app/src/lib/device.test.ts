import { describe, expect, test } from 'vitest'
import { classifyDevice } from './device'

describe('classifyDevice', () => {
  test('a narrow screen is a phone, touch or not', () => {
    expect(classifyDevice({ width: 390, touch: true })).toEqual({ kind: 'phone', roomy: false })
    expect(classifyDevice({ width: 639, touch: false })).toEqual({ kind: 'phone', roomy: false })
  })

  test('a mid-size screen is a tablet', () => {
    expect(classifyDevice({ width: 640, touch: false })).toEqual({ kind: 'tablet', roomy: false })
    expect(classifyDevice({ width: 820, touch: true })).toEqual({ kind: 'tablet', roomy: false })
  })

  test('a tablet in landscape stays a tablet but gets the roomy layout', () => {
    expect(classifyDevice({ width: 1180, touch: true })).toEqual({ kind: 'tablet', roomy: true })
  })

  test('a wide screen with a pointer is a roomy desktop', () => {
    expect(classifyDevice({ width: 1024, touch: false })).toEqual({ kind: 'desktop', roomy: true })
  })
})
