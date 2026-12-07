import { useEffect, useState } from 'react'
import { useClerk } from '@clerk/react'
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link'
import { openUrl } from '@tauri-apps/plugin-opener'
import { LogIn } from 'lucide-react'
import { match } from 'ts-pattern'
import { t } from '@/i18n'
import { useLanguage } from '@/hooks/useLanguage'
import { APP_SIGN_IN_PATH, ticketFromLink } from '@/lib/nativeApp'
import { Button } from '../ui/button'

type Status = 'idle' | 'waiting' | 'signing-in' | 'failed'

// Sign-in inside the Android app: the system browser signs in on the website, which opens the app again with a
// one-time ticket; the app redeems it with Clerk's `ticket` strategy.
export function NativeSignIn() {
  const clerk = useClerk()
  const { lang } = useLanguage()
  const tx = t[lang]
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    const redeem = async (links: string[]) => {
      const ticket = links.map(link => ticketFromLink({ link })).find(Boolean)
      if (!ticket || !clerk.client) return
      setStatus('signing-in')
      try {
        const signIn = await clerk.client.signIn.create({ strategy: 'ticket', ticket })
        await clerk.setActive({ session: signIn.createdSessionId })
      } catch (error) {
        console.error('App sign-in failed', error)
        setStatus('failed')
      }
    }
    void getCurrent().then(links => links && redeem(links))
    const stop = onOpenUrl(links => void redeem(links))
    return () => { void stop.then(unlisten => unlisten()) }
  }, [clerk])

  const openBrowser = () => {
    setStatus('waiting')
    void openUrl(`${window.location.origin}${APP_SIGN_IN_PATH}`)
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="touch" className="h-14 w-full text-lg" onClick={openBrowser} disabled={status === 'signing-in'}>
        <LogIn aria-hidden />
        {status === 'signing-in' ? tx.appSignInSigningIn : tx.appSignInWithBrowser}
      </Button>
      <p role="status" className="text-center text-sm text-cream/70">
        {match(status)
          .with('failed', () => tx.appSignInFailedHint)
          .with('waiting', () => tx.appSignInWaiting)
          .with('idle', 'signing-in', () => tx.appSignInBrowserHint)
          .exhaustive()}
      </p>
    </div>
  )
}
