import { useState } from 'react'
import { Download, RotateCw } from 'lucide-react'
import { match } from 'ts-pattern'
import { useAppUpdate } from '@/hooks/useAppUpdate'
import { useLanguage } from '@/hooks/useLanguage'
import { installAppUpdate, type UpdateProgress } from '@/lib/installAppUpdate'
import { t } from '../i18n'

type UpdateState = { phase: 'idle' } | UpdateProgress | { phase: 'failed' }

// A strip above the app bar when a newer Android build exists. Update downloads it with progress, Android asks once to
// install it, and the app reopens as the new version. Never on the website.
export default function AppUpdateBanner() {
  const release = useAppUpdate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const [state, setState] = useState<UpdateState>({ phase: 'idle' })
  if (!release) return null

  async function update(apkUrl: string) {
    setState({ phase: 'downloading', received: 0, total: 0 })
    try {
      await installAppUpdate({ apkUrl, onProgress: setState })
    } catch {
      setState({ phase: 'failed' })
    }
  }

  const button = 'mt-2 flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-bg/15 px-3 text-sm font-semibold'
  const percent = state.phase === 'downloading' && state.total > 0 ? Math.round((state.received / state.total) * 100) : null

  return (
    <div role="status" className="fixed inset-x-0 top-0 z-60 flex flex-col bg-cobalt pt-safe-top text-bg">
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
            <button type="button" onClick={() => void update(release.apkUrl)} className={button}>
              <Download aria-hidden className="size-4" />
              {tx.updateApp}
            </button>
          ))
          .with('failed', () => (
            <button type="button" onClick={() => void update(release.apkUrl)} className={button}>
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
