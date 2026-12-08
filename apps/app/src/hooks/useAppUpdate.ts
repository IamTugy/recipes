import { useQuery } from '@tanstack/react-query'
import { getVersion } from '@tauri-apps/api/app'
import { match } from 'ts-pattern'
import { z } from 'zod'
import { isNativeApp } from '@/lib/nativeApp'
import { fetchLatestAppRelease, isNewerRelease } from '@/lib/appRelease'
import { fetchAppSource, fetchPlayUpdate, updateChannel } from '@/lib/appUpdateChannel'

// An update this install can take, through the channel it came from (lib/appUpdateChannel.ts).
export type AppUpdate =
  | { channel: 'release-apk'; version: string; apkUrl: string }
  | { channel: 'play'; version: string }

// `pnpm dev:preview` only: `?previewUpdate=1.4.4` shows the banner on the website, to check the layout around it.
const previewUpdate = import.meta.env.MODE === 'preview'
  ? z.string().regex(/^\d+\.\d+\.\d+$/).nullable().catch(null).parse(new URLSearchParams(window.location.search).get('previewUpdate'))
  : null

// In the Android app: the newer version this install can update to, otherwise null. Always null on the website.
export function useAppUpdate(): AppUpdate | null {
  const { data: source } = useQuery({ queryKey: ['native-app-source'], queryFn: fetchAppSource, enabled: isNativeApp, staleTime: Infinity })
  const channel = source === undefined ? undefined : updateChannel({ source })
  const { data: installed } = useQuery({ queryKey: ['native-app-version'], queryFn: getVersion, enabled: isNativeApp, staleTime: Infinity })
  const { data: release } = useQuery({
    queryKey: ['latest-app-release'],
    queryFn: fetchLatestAppRelease,
    enabled: channel === 'release-apk',
    staleTime: 60 * 60_000,
  })
  const { data: play } = useQuery({
    queryKey: ['play-app-update'],
    queryFn: fetchPlayUpdate,
    enabled: channel === 'play',
    staleTime: 60 * 60_000,
  })
  if (previewUpdate) return { channel: 'play', version: previewUpdate }
  return match(channel)
    .with('release-apk', (): AppUpdate | null =>
      installed !== undefined && release && isNewerRelease({ installed, release })
        ? { channel: 'release-apk', version: release.version, apkUrl: release.apkUrl }
        : null)
    .with('play', (): AppUpdate | null => (play ? { channel: 'play', version: play.version } : null))
    .with('none', undefined, () => null)
    .exhaustive()
}
