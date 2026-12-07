import { describe, expect, it } from 'vitest'
import { isNewerRelease, releaseFromGithub } from './appRelease'

const apk = (version: string) => ({ name: `recipes-${version}.apk`, browser_download_url: `https://example.com/recipes-${version}.apk` })

describe('releaseFromGithub', () => {
  it('reads the version from the tag and finds its APK', () => {
    const release = releaseFromGithub({ release: { tag_name: 'android-v1.2.0', assets: [{ ...apk('1.2.0'), name: 'recipes-1.2.0.aab' }, apk('1.2.0')] } })
    expect(release).toEqual({ version: '1.2.0', apkUrl: 'https://example.com/recipes-1.2.0.apk' })
  })

  it('is nothing without an APK or a version tag', () => {
    expect(releaseFromGithub({ release: { tag_name: 'android-v1.2.0', assets: [] } })).toBeNull()
    expect(releaseFromGithub({ release: { tag_name: 'web-build', assets: [apk('1.2.0')] } })).toBeNull()
  })
})

describe('isNewerRelease', () => {
  const release = { version: '1.2.0', apkUrl: 'https://example.com/recipes-1.2.0.apk' }

  it('offers only a newer build', () => {
    expect(isNewerRelease({ installed: '1.1.0', release })).toBe(true)
    expect(isNewerRelease({ installed: '1.2.0', release })).toBe(false)
    expect(isNewerRelease({ installed: '1.3.0', release })).toBe(false)
    expect(isNewerRelease({ installed: '1.1.0', release: null })).toBe(false)
  })
})
