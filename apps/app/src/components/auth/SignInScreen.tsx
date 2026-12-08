import { SignIn } from '@clerk/react'
import { ChefHat } from 'lucide-react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'
import { LanguageSwitch } from '../LanguageSwitch'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'
import { setGuestMode } from '@/lib/guestMode'

// The cookbook's front door (docs/DESIGN.md §0): calm and compact. The language switch at the top, then the name and
// the sign-in together in one column, centred on every screen, so there is no empty block to wonder about. Phone,
// tablet, desktop and the Android app all draw this same column; wider screens only get more margin around it.
// `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back). `allowGuest` adds
// "Continue without an account", which opens the app as a guest on this same address.
export function SignInScreen({ afterSignInUrl, allowGuest = false }: { afterSignInUrl?: string; allowGuest?: boolean } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-bg pt-safe-top pb-safe-bottom ps-safe-left pe-safe-right text-ink">
      <div className="flex justify-end p-4">
        <LanguageSwitch onPick={rememberSignedOutLanguage} />
      </div>

      <section className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-10 px-6 pb-12">
        <header className="flex flex-col items-start gap-5">
          <span aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-wine-fill text-on-wine">
            <ChefHat className="size-7" />
          </span>
          <h1 className="font-display text-5xl leading-none font-black text-balance text-wine">{tx.siteTitle}</h1>
        </header>
        {isNativeApp
          ? <NativeSignIn />
          : <SignIn appearance={signInAppearance} forceRedirectUrl={afterSignInUrl} />}
        {allowGuest && (
          <button
            type="button"
            onClick={() => setGuestMode({ on: true })}
            className="-mt-4 h-12 rounded-full text-base font-medium text-ink/70 underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-wine"
          >
            {tx.continueAsGuest}
          </button>
        )}
      </section>
    </main>
  )
}
