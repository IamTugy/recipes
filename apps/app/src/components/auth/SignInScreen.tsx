import { SignIn } from '@clerk/react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import logoTile from '../../assets/logo-tile.png'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'
import { LanguageSwitch } from '../LanguageSwitch'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'

// The one loud screen (docs/DESIGN.md §0): the cookbook's name set huge on the wine of the enamel pot's rim, and the
// sign-in controls on a white sheet below it, low where a thumb reaches them. On a tablet or desktop the two sit side
// by side. `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back to itself).
export function SignInScreen({ afterSignInUrl }: { afterSignInUrl?: string } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-wine-fill pl-safe-left pr-safe-right text-ink roomy:flex-row">
      <header className="relative flex flex-1 flex-col justify-between gap-8 px-6 pt-safe-top pb-14 text-on-wine roomy:pb-12">
        <div className="flex items-center justify-between pt-4">
          <img src={logoTile} alt="" className="size-14 rounded-2xl shadow-lg" />
          <LanguageSwitch onPick={rememberSignedOutLanguage} className="border-0 bg-bg" />
        </div>
        <h1 className="max-w-md font-display text-5xl leading-tight font-black tablet:text-6xl">{tx.siteTitle}</h1>
      </header>

      <section className="-mt-8 flex flex-col rounded-t-4xl bg-bg px-6 pt-8 pb-safe-bottom shadow-lg roomy:mt-0 roomy:w-md roomy:justify-center roomy:rounded-none roomy:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-4 pb-8">
          <h2 className="text-2xl font-semibold text-ink">{tx.signInTitle}</h2>
          {isNativeApp
            ? <NativeSignIn />
            : <SignIn appearance={signInAppearance} forceRedirectUrl={afterSignInUrl} />}
        </div>
      </section>
    </main>
  )
}
