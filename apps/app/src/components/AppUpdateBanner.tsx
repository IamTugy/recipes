import { openUrl } from '@tauri-apps/plugin-opener'
import { Download } from 'lucide-react'
import { useNativeAppOutdated } from '@/hooks/useNativeAppOutdated'
import { useLanguage } from '@/hooks/useLanguage'
import { APP_DOWNLOAD_URL } from '@/lib/nativeVersion'
import { t } from '../i18n'

// A strip above the app bar when the installed Android app is older than the website needs. Never on the website.
export default function AppUpdateBanner() {
  const outdated = useNativeAppOutdated()
  const { lang } = useLanguage()
  const tx = t[lang]
  if (!outdated) return null

  return (
    <div role="status" className="fixed inset-x-0 top-0 z-60 flex items-center gap-3 bg-amber px-4 pt-safe-top pb-2 text-bg">
      <p className="min-w-0 flex-1 pt-2 text-sm font-medium">{tx.appUpdateAvailable}</p>
      <button
        type="button"
        onClick={() => void openUrl(APP_DOWNLOAD_URL)}
        className="mt-2 flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-bg/15 px-3 text-sm font-semibold"
      >
        <Download aria-hidden className="size-4" />
        {tx.updateApp}
      </button>
    </div>
  )
}
