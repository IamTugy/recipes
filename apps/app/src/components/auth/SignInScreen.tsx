import { SignIn } from '@clerk/react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import logoTile from '../../assets/logo-tile.png'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'
import { LanguageSwitch } from '../LanguageSwitch'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'

// A full app screen rather than a card on a page: the brand sits in the upper half, the sign-in controls sit low
// where a thumb reaches them on a phone, and both centre as one column on a tablet or desktop.
// `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back to itself).
export function SignInScreen({ afterSignInUrl }: { afterSignInUrl?: string } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-bg pt-safe-top pb-safe-bottom pl-safe-left pr-safe-right text-cream">
      <div className="flex justify-end px-5 pt-4">
        <LanguageSwitch onPick={rememberSignedOutLanguage} />
      </div>

      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col px-6 pb-8 sm:justify-center sm:gap-12">
        <header className="flex flex-1 flex-col items-center justify-center gap-5 text-center sm:flex-none">
          <img src={logoTile} alt="" className="size-20 drop-shadow-lg" />
          <h1 className="text-4xl font-semibold leading-tight text-cream">{tx.siteTitle}</h1>
        </header>

        {isNativeApp
          ? <NativeSignIn />
          : <SignIn appearance={signInAppearance} forceRedirectUrl={afterSignInUrl} />}
      </div>
    </main>
  )
}
