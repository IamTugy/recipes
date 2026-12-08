import { useCallback, useEffect, useRef, useState } from 'react'
import { useClerk } from '@clerk/react'
import { useNavigate } from '@tanstack/react-router'
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link'
import { match } from 'ts-pattern'
import { t } from '@/i18n'
import { useLanguage } from '@/hooks/useLanguage'
import { claimAppSignInTicket } from '@/lib/appSignIn'
import { authTabSupported, installedAppId, openAuthTab } from '@/lib/authTab'
import { nativeGoogleSignIn } from '@/lib/googleSignIn'
import { appSignInUrl, ticketFromLink } from '@/lib/nativeApp'
import { createPkcePair } from '@/lib/pkce'
import googleMark from '@/assets/google-g.svg'
import { Button } from '../ui/button'

type Status = 'idle' | 'google' | 'waiting' | 'not-finished' | 'signing-in' | 'failed'

// Sign-in inside the Android app. First Android's own "Sign in with Google" sheet (Credential Manager): the phone's
// accounts, a Google ID token, and Clerk signs in with it right here in the app, no browser at all.
//
// The fallback, when the sheet can't run (an older app, no Google Play services, a phone without the Android OAuth
// client set up) or when asked for: the website signs in in an Auth Tab over the app (Google refuses OAuth in the
// app's WebView) and ends on the app's link with a one-time ticket, which closes the tab; the app redeems the ticket
// with Clerk's `ticket` strategy. A plain Custom Tab hands the link back through the deep-link plugin instead, and
// should the browser not open the app, the app claims the same ticket from the API with its PKCE verifier.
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

  // A Custom Tab's website opens the app with the ticket: at launch (getCurrent) or while it runs (onOpenUrl).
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

  const signInInBrowser = async () => {
    setStatus('waiting')
    const [pair, app, authTab] = await Promise.all([createPkcePair(), installedAppId(), authTabSupported()])
    verifier.current = pair.verifier
    const url = appSignInUrl({ origin: window.location.origin, challenge: pair.challenge, app, lang, tab: authTab ? 'auth' : undefined })
    const result = await openAuthTab({ url })
    match(result)
      .with({ status: 'returned' }, ({ url: link }) => {
        const ticket = ticketFromLink({ link })
        if (ticket) void redeem({ ticket })
        else setStatus('failed')
      })
      .with({ status: 'cancelled' }, () => setStatus('not-finished'))
      // The ticket comes back on the app's link or by claim (the effects above).
      .with({ status: 'opened' }, () => {})
      .exhaustive()
  }

  const signInWithGoogle = async () => {
    setStatus('google')
    const result = await nativeGoogleSignIn()
    await match(result)
      .with({ status: 'ok' }, async ({ idToken }) => {
        setStatus('signing-in')
        try {
          const signInOrUp = await clerk.authenticateWithGoogleOneTap({ token: idToken })
          if (signInOrUp.status !== 'complete' || !signInOrUp.createdSessionId) {
            // A sign-up Clerk needs more for: the website's full flow asks for it.
            console.warn('Google sign-in needs more steps', signInOrUp.status)
            return signInInBrowser()
          }
          await clerk.setActive({ session: signInOrUp.createdSessionId })
          await navigate({ to: '/' })
        } catch (error) {
          console.error('Clerk refused the Google sign-in', error)
          setStatus('failed')
        }
      })
      .with({ status: 'cancelled' }, () => setStatus('idle'))
      .with({ status: 'no-account' }, { status: 'unsupported' }, () => signInInBrowser())
      .with({ status: 'error' }, ({ message }) => {
        console.error('Native Google sign-in failed, using the browser', message)
        return signInInBrowser()
      })
      .exhaustive()
  }

  const busy = status === 'google' || status === 'signing-in'

  return (
    <div className="flex flex-col gap-3">
      <Button size="touch" className="h-14 w-full gap-3 rounded-full text-lg" onClick={() => void signInWithGoogle()} disabled={busy}>
        <img src={googleMark} alt="" className="size-6 rounded-full bg-card p-0.5" />
        {status === 'signing-in' ? tx.appSignInSigningIn : tx.appSignInWithGoogle}
      </Button>
      <p role="status" className="text-center text-sm text-ink/70">
        {match(status)
          .with('failed', () => tx.appSignInFailedHint)
          .with('waiting', () => tx.appSignInWaiting)
          .with('not-finished', () => tx.appSignInNotFinished)
          .with('idle', 'google', 'signing-in', () => tx.appSignInGoogleHint)
          .exhaustive()}
      </p>
      <Button variant="ghost" size="touch" className="self-center text-sm" onClick={() => void signInInBrowser()} disabled={busy}>
        {tx.appSignInWithBrowser}
      </Button>
    </div>
  )
}
