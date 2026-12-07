import { describe, expect, it } from 'vitest'
import { isNativeAppOutdated, REQUIRED_NATIVE_VERSION } from './nativeVersion'

describe('isNativeAppOutdated', () => {
  it('reads the required version from native-version.json', () => {
    expect(REQUIRED_NATIVE_VERSION).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('is outdated below the required version', () => {
    expect(isNativeAppOutdated({ installed: '0.1.0', required: '1.0.0' })).toBe(true)
    expect(isNativeAppOutdated({ installed: '1.2.9', required: '1.10.0' })).toBe(true)
  })

  it('is current at or above it', () => {
    expect(isNativeAppOutdated({ installed: '1.0.0', required: '1.0.0' })).toBe(false)
    expect(isNativeAppOutdated({ installed: '1.1.0', required: '1.0.0' })).toBe(false)
  })
})
