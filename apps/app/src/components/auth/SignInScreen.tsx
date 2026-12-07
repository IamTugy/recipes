import { SignIn } from '@clerk/react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import logoTile from '../../assets/logo-tile.png'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'

// A full app screen rather than a card on a page: the brand sits in the upper half, the sign-in controls sit low
// where a thumb reaches them on a phone, and both centre as one column on a tablet or desktop.
// `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back to itself).
export function SignInScreen({ afterSignInUrl }: { afterSignInUrl?: string } = {}) {
  const { lang, setLang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-bg pt-safe-top pb-safe-bottom pl-safe-left pr-safe-right text-cream">
      <div className="flex justify-end px-5 pt-4">
        <button
          type="button"
          onClick={() => setLang(lang === 'he' ? 'en' : 'he')}
          className="rounded-full px-3 py-2 text-sm font-medium text-cream/60 transition-colors hover:text-cream focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-amber"
        >
          {tx.switchLanguage}
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col px-6 pb-8 sm:justify-center sm:gap-12">
        <header className="flex flex-1 flex-col items-center justify-center gap-5 text-center sm:flex-none">
          <img src={logoTile} alt="" className="size-20 drop-shadow-lg" />
          <div className="flex flex-col gap-2">
            <h1 className="font-serif text-4xl font-semibold leading-tight text-cream">{tx.siteTitle}</h1>
            <p className="text-base text-cream/60">{tx.signInTagline}</p>
          </div>
        </header>

        {isNativeApp
          ? <NativeSignIn />
          : <SignIn appearance={signInAppearance} forceRedirectUrl={afterSignInUrl} />}
      </div>
    </main>
  )
}
