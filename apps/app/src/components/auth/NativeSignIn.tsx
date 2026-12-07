import { useCallback, useEffect, useRef, useState } from 'react'
import { useClerk } from '@clerk/react'
import { useNavigate } from '@tanstack/react-router'
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link'
import { LogIn } from 'lucide-react'
import { match } from 'ts-pattern'
import { t } from '@/i18n'
import { useLanguage } from '@/hooks/useLanguage'
import { claimAppSignInTicket } from '@/lib/appSignIn'
import { installedAppId, openAuthTab } from '@/lib/authTab'
import { appSignInUrl, ticketFromLink } from '@/lib/nativeApp'
import { createPkcePair } from '@/lib/pkce'
import { Button } from '../ui/button'

type Status = 'idle' | 'waiting' | 'not-finished' | 'signing-in' | 'failed'

// Sign-in inside the Android app. A Custom Tab over the app signs in on the website (Google refuses OAuth in the
// app's WebView), which opens the app again with a one-time ticket: Android closes the tab and the app redeems the
// ticket with Clerk's `ticket` strategy, then shows home. Should the browser not open the app, the app claims the
// same ticket from the API with its PKCE verifier as soon as it is back in front.
export function NativeSignIn() {
  const clerk = useClerk()
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const [status, setStatus] = useState<Status>('idle')
  const verifier = useRef<string | null>(null)
  const redeeming = useRef(false)

  const redeem = useCallback(async ({ ticket }: { ticket: string }) => {
    // The link and the claim carry the same ticket, and it works once.
    if (redeeming.current || !clerk.client || clerk.user) return
    redeeming.current = true
    verifier.current = null
    setStatus('signing-in')
    try {
      const signIn = await clerk.client.signIn.create({ strategy: 'ticket', ticket })
      await clerk.setActive({ session: signIn.createdSessionId })
      await navigate({ to: '/' })
    } catch (error) {
      console.error('App sign-in failed', error)
      setStatus('failed')
    } finally {
      redeeming.current = false
    }
  }, [clerk, navigate])

  // The website opens the app with the ticket: at launch (getCurrent) or while it runs (onOpenUrl).
  useEffect(() => {
    const fromLinks = (links: string[] | null) => {
      const ticket = links?.map(link => ticketFromLink({ link })).find(Boolean)
      if (ticket) void redeem({ ticket })
    }
    void getCurrent().then(fromLinks)
    const stop = onOpenUrl(fromLinks)
    return () => { void stop.then(unlisten => unlisten()) }
  }, [redeem])

  // Back in front without the link (the browser didn't open the app, or the tab was closed): claim the ticket.
  useEffect(() => {
    const claim = async () => {
      const pending = verifier.current
      if (document.visibilityState !== 'visible' || !pending || redeeming.current) return
      try {
        const ticket = await claimAppSignInTicket({ verifier: pending })
        if (ticket) return void redeem({ ticket })
        if (verifier.current === pending && !redeeming.current) setStatus('not-finished')
      } catch (error) {
        console.error('Claiming the app sign-in failed', error)
        setStatus('failed')
      }
    }
    const onVisible = () => void claim()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [redeem])

  const openSignIn = async () => {
    setStatus('waiting')
    const [pair, app] = await Promise.all([createPkcePair(), installedAppId()])
    verifier.current = pair.verifier
    await openAuthTab({ url: appSignInUrl({ origin: window.location.origin, challenge: pair.challenge, app, lang }) })
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="touch" className="h-14 w-full text-lg" onClick={() => void openSignIn()} disabled={status === 'signing-in'}>
        <LogIn aria-hidden />
        {status === 'signing-in' ? tx.appSignInSigningIn : tx.appSignInWithBrowser}
      </Button>
      <p role="status" className="text-center text-sm text-ink/70">
        {match(status)
          .with('failed', () => tx.appSignInFailedHint)
          .with('waiting', () => tx.appSignInWaiting)
          .with('not-finished', () => tx.appSignInNotFinished)
          .with('idle', 'signing-in', () => tx.appSignInBrowserHint)
          .exhaustive()}
      </p>
    </div>
  )
}
