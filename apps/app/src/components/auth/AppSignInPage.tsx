import { useEffect } from 'react'
import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { Smartphone } from 'lucide-react'
import { t } from '@/i18n'
import { useLanguage } from '@/hooks/useLanguage'
import { fetchAppSignInTicket } from '@/lib/appSignIn'
import { APP_SIGN_IN_PATH, appAuthLink } from '@/lib/nativeApp'
import { buttonVariants } from '../ui/button'
import { SignInScreen } from './SignInScreen'

// Opened by the Android app in the system browser. Signs in with Clerk as on the website, then hands a one-time ticket
// back to the app through its link, and the app signs in as the same person.
export default function AppSignInPage() {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { lang } = useLanguage()
  const tx = t[lang]
  const ticket = useQuery({
    queryKey: ['app-sign-in-ticket'],
    queryFn: () => fetchAppSignInTicket({ getToken }),
    enabled: isLoaded && !!isSignedIn,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
  const link = ticket.data ? appAuthLink({ ticket: ticket.data }) : null

  useEffect(() => {
    if (link) window.location.assign(link)
  }, [link])

  if (isLoaded && !isSignedIn) return <SignInScreen afterSignInUrl={APP_SIGN_IN_PATH} />

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 pt-safe-top pb-safe-bottom text-center text-cream">
      <Smartphone aria-hidden className="size-12 text-amber" />
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="font-serif text-3xl font-semibold">{ticket.isError ? tx.appSignInFailed : tx.appSignInOpening}</h1>
        <p className="text-base text-cream/70">{ticket.isError ? tx.appSignInFailedHint : tx.appSignInOpeningHint}</p>
      </div>
      {link && <a href={link} className={buttonVariants({ size: 'touch' })}>{tx.appSignInOpen}</a>}
      {ticket.isError && (
        <button type="button" onClick={() => ticket.refetch()} className={buttonVariants({ size: 'touch' })}>
          {tx.appSignInTryAgain}
        </button>
      )}
    </main>
  )
}
