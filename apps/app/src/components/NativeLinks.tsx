import { useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link'
import { appPathFromLink, isNativeApp } from '@/lib/nativeApp'

// In the Android app: a shared recipe link tapped anywhere on the phone opens the app (App Links, assetlinks.json)
// and shows that recipe, whether the app was closed or already open. Renders nothing.
export default function NativeLinks() {
  const router = useRouter()

  useEffect(() => {
    if (!isNativeApp) return
    const open = (links: string[] | null) => {
      const path = links?.map(link => appPathFromLink({ link })).find(Boolean)
      if (path) void router.navigate({ href: path })
    }
    void getCurrent().then(open)
    const stop = onOpenUrl(open)
    return () => { void stop.then(unlisten => unlisten()) }
  }, [router])

  return null
}
