import { describe, expect, it } from 'vitest'
import { RELEASE_APK_SIGNER, updateChannel, versionFromCode } from './appUpdateChannel'
import assetlinks from '../../public/.well-known/assetlinks.json'

const PLAY_SIGNER = 'F0:52:B7:51:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00'
const DEBUG_SIGNER = 'AA:BB:CC:DD:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00'

describe('updateChannel', () => {
  it('sends a Google Play install to Play, whatever it is signed with', () => {
    expect(updateChannel({ source: { installer: 'com.android.vending', signer: PLAY_SIGNER } })).toBe('play')
  })

  it('updates a release-APK install from the next release APK, whoever installed it', () => {
    expect(updateChannel({ source: { installer: 'com.google.android.packageinstaller', signer: RELEASE_APK_SIGNER } })).toBe('release-apk')
    expect(updateChannel({ source: { installer: 'dev.tugy.recipes', signer: RELEASE_APK_SIGNER.toLowerCase() } })).toBe('release-apk')
    expect(updateChannel({ source: { installer: null, signer: RELEASE_APK_SIGNER } })).toBe('release-apk')
  })

  it('offers no APK to a copy signed by another key, as Android would refuse it', () => {
    // The bug this prevents: a Play-signed copy that Play no longer owns (or a debug build) offered the release APK.
    expect(updateChannel({ source: { installer: null, signer: PLAY_SIGNER } })).toBe('none')
    expect(updateChannel({ source: { installer: 'com.google.android.packageinstaller', signer: DEBUG_SIGNER } })).toBe('none')
    expect(updateChannel({ source: { installer: null, signer: null } })).toBe('none')
  })

  it('keeps apps from before the check on the release APK, the only way they were published', () => {
    expect(updateChannel({ source: null })).toBe('release-apk')
  })
})

describe('versionFromCode', () => {
  it('reads the Tauri version code', () => {
    expect(versionFromCode({ versionCode: 1_002_000 })).toBe('1.2.0')
    expect(versionFromCode({ versionCode: 2_010_003 })).toBe('2.10.3')
  })
})

describe('RELEASE_APK_SIGNER', () => {
  it('is one of the keys assetlinks.json trusts, so release installs open recipe links', () => {
    expect(assetlinks[0].target.sha256_cert_fingerprints).toContain(RELEASE_APK_SIGNER)
  })
})
