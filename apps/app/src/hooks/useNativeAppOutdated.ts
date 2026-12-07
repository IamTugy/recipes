import { useQuery } from '@tanstack/react-query'
import { getVersion } from '@tauri-apps/api/app'
import { isNativeApp } from '@/lib/nativeApp'
import { isNativeAppOutdated } from '@/lib/nativeVersion'

// In the Android app: whether the installed app is older than this web build needs. Undefined until it's known; always
// false on the website.
export function useNativeAppOutdated(): boolean | undefined {
  const { data: installed } = useQuery({ queryKey: ['native-app-version'], queryFn: getVersion, enabled: isNativeApp, staleTime: Infinity })
  if (!isNativeApp) return false
  return installed === undefined ? undefined : isNativeAppOutdated({ installed })
}
