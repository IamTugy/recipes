import semver from 'semver'
import { z } from 'zod'

// The newest signed Android build, published by .github/workflows/android-release.yml as a GitHub release tagged
// android-v<version> with recipes-<version>.apk. VITE_APP_RELEASE_FEED points a test build at a local copy.
const RELEASE_FEED = import.meta.env.VITE_APP_RELEASE_FEED ?? 'https://api.github.com/repos/IamTugy/recipes/releases/latest'

const githubRelease = z.object({
  tag_name: z.string(),
  assets: z.array(z.object({ name: z.string(), browser_download_url: z.url() })),
})

export type AppRelease = { version: string; apkUrl: string }

export function releaseFromGithub({ release }: { release: z.infer<typeof githubRelease> }): AppRelease | null {
  const version = semver.valid(release.tag_name.replace(/^android-v/, ''))
  const apk = release.assets.find(asset => asset.name === `recipes-${version}.apk`)
  return version && apk ? { version, apkUrl: apk.browser_download_url } : null
}

export async function fetchLatestAppRelease(): Promise<AppRelease | null> {
  const response = await fetch(RELEASE_FEED, { headers: { Accept: 'application/vnd.github+json' } })
  if (!response.ok) throw new Error(`The release feed answered ${response.status}`)
  return releaseFromGithub({ release: githubRelease.parse(await response.json()) })
}

export function isNewerRelease({ installed, release }: { installed: string; release: AppRelease | null }): boolean {
  return release !== null && semver.gt(release.version, installed)
}
