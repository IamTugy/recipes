import { useState } from 'react'
import { Download, RotateCw } from 'lucide-react'
import { match } from 'ts-pattern'
import { useAppUpdate, type AppUpdate } from '@/hooks/useAppUpdate'
import { usePublishedHeight } from '@/hooks/usePublishedHeight'
import { useLanguage } from '@/hooks/useLanguage'
import { installAppUpdate, type UpdateProgress } from '@/lib/installAppUpdate'
import { startPlayUpdate } from '@/lib/appUpdateChannel'
import { t } from '../i18n'

type UpdateState = { phase: 'idle' } | UpdateProgress | { phase: 'failed' }

// A strip at the top when a newer Android build exists for this install. It takes its own room: its height goes out as
// --update-banner-height, which every screen's top inset (pt-safe-top) includes, so the app bar, the sign-in
// screen's language switch and everything else start below it instead of under it. Full-screen layers (sheets, the
// expanded cooking view) still cover it. A Google Play install opens Play's
// update screen; a release-APK install downloads the next APK with progress, Android asks once to install it, and the
// app reopens as the new version. Never on the website, and never an APK the installed app's key can't take.
export default function AppUpdateBanner() {
  const release = useAppUpdate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const [state, setState] = useState<UpdateState>({ phase: 'idle' })
  const publishHeight = usePublishedHeight({ variable: '--update-banner-height' })
  if (!release) return null

  async function update(available: AppUpdate) {
    try {
      await match(available)
        .with({ channel: 'play' }, () => startPlayUpdate())
        .with({ channel: 'release-apk' }, ({ apkUrl }) => {
          setState({ phase: 'downloading', received: 0, total: 0 })
          return installAppUpdate({ apkUrl, onProgress: setState })
        })
        .exhaustive()
    } catch (error) {
      console.error('App update failed', error)
      setState({ phase: 'failed' })
    }
  }

  const button = 'mt-2 flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-bg/15 px-3 text-sm font-semibold'
  const percent = state.phase === 'downloading' && state.total > 0 ? Math.round((state.received / state.total) * 100) : null

  return (
    <div ref={publishHeight} role="status" className="fixed inset-x-0 top-0 z-40 flex flex-col bg-wine-fill pt-device-top text-bg print:hidden">
      <div className="flex items-center gap-3 px-4 pb-2">
        <p className="min-w-0 flex-1 pt-2 text-sm font-medium">
          {match(state)
            .with({ phase: 'idle' }, () => tx.appUpdateAvailable(release.version))
            .with({ phase: 'downloading' }, () => tx.appUpdateDownloading(percent))
            .with({ phase: 'installing' }, () => tx.appUpdateInstalling)
            .with({ phase: 'failed' }, () => tx.appUpdateFailed)
            .exhaustive()}
        </p>
        {match(state.phase)
          .with('idle', () => (
            <button type="button" onClick={() => void update(release)} className={button}>
              <Download aria-hidden className="size-4" />
              {tx.updateApp}
            </button>
          ))
          .with('failed', () => (
            <button type="button" onClick={() => void update(release)} className={button}>
              <RotateCw aria-hidden className="size-4" />
              {tx.appSignInTryAgain}
            </button>
          ))
          .with('downloading', 'installing', () => null)
          .exhaustive()}
      </div>
      {state.phase === 'downloading' && (
        <div className="h-1 bg-bg/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}>
          <div className="h-full bg-bg transition-[width]" style={{ width: `${percent ?? 0}%` }} />
        </div>
      )}
    </div>
  )
}
