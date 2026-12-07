import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyDevice } from './device.ts'

test('a narrow screen is a phone, touch or not', () => {
  assert.deepEqual(classifyDevice({ width: 390, touch: true }), { kind: 'phone', roomy: false })
  assert.deepEqual(classifyDevice({ width: 639, touch: false }), { kind: 'phone', roomy: false })
})

test('a mid-size screen is a tablet', () => {
  assert.deepEqual(classifyDevice({ width: 640, touch: false }), { kind: 'tablet', roomy: false })
  assert.deepEqual(classifyDevice({ width: 820, touch: true }), { kind: 'tablet', roomy: false })
})

test('a tablet in landscape stays a tablet but gets the roomy layout', () => {
  assert.deepEqual(classifyDevice({ width: 1180, touch: true }), { kind: 'tablet', roomy: true })
})

test('a wide screen with a pointer is a roomy desktop', () => {
  assert.deepEqual(classifyDevice({ width: 1024, touch: false }), { kind: 'desktop', roomy: true })
})
