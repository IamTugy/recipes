import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findViolations } from './check-design-tokens.ts'

const rulesHit = (source: string) => findViolations({ source }).map(v => `${v.rule.name}: ${v.match}`)

test('tokens pass', () => {
  assert.deepEqual(rulesHit(`<div className="bg-card text-cream/60 ms-2 pe-4 h-14 rounded-2xl text-start" />`), [])
})

test('safe-area spacing is physical on purpose and passes', () => {
  assert.deepEqual(rulesHit(`className="pt-safe-top pl-safe-left pr-safe-right"`), [])
  assert.deepEqual(rulesHit(`className="pt-[env(safe-area-inset-top)]"`), [])
})

test('raw colours fail', () => {
  assert.deepEqual(rulesHit(`className="bg-[#fff] text-[rgb(1,2,3)]"`), ['raw colour: bg-[#fff]', 'raw colour: text-[rgb(1,2,3)]'])
})

test('raw sizes fail', () => {
  assert.deepEqual(rulesHit(`className="text-[13px] w-[317px]"`), ['raw size: text-[13px]', 'raw size: w-[317px]'])
})

test('physical directions fail', () => {
  assert.deepEqual(rulesHit(`className="ml-2 text-right"`), ['physical direction: ml-2', 'physical direction: text-right'])
})

test('words that only look like utilities pass', () => {
  assert.deepEqual(rulesHit(`const key = 'pr-open'; const label = "left-handed"`), [])
})

test('physical radius and border sides fail', () => {
  assert.deepEqual(rulesHit(`className="rounded-l-lg border-r"`), ['physical direction: rounded-l-lg', 'physical direction: border-r'])
})

test('variant prefixes are still checked', () => {
  assert.deepEqual(rulesHit(`className="roomy:pl-8"`), ['physical direction: pl-8'])
})
