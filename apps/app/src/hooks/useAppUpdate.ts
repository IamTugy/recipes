import { useQuery } from '@tanstack/react-query'
import { getVersion } from '@tauri-apps/api/app'
import { isNativeApp } from '@/lib/nativeApp'
import { fetchLatestAppRelease, isNewerRelease, type AppRelease } from '@/lib/appRelease'

// In the Android app: the newest signed build when it's newer than the one installed, otherwise null. Always null on
// the website.
export function useAppUpdate(): AppRelease | null {
  const { data: installed } = useQuery({ queryKey: ['native-app-version'], queryFn: getVersion, enabled: isNativeApp, staleTime: Infinity })
  const { data: release } = useQuery({
    queryKey: ['latest-app-release'],
    queryFn: fetchLatestAppRelease,
    enabled: isNativeApp,
    staleTime: 60 * 60_000,
  })
  if (installed === undefined || release === undefined) return null
  return release && isNewerRelease({ installed, release }) ? release : null
}
