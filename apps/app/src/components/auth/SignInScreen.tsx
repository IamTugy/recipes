import { SignIn } from '@clerk/react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'
import { LanguageSwitch } from '../LanguageSwitch'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'

// The cookbook's front page (docs/DESIGN.md §0): a cover, not a photo. The name fills a wine cover in the book serif,
// set big like a title page, and the sign-in sits below in the thumb zone. On a tablet or desktop the cover takes the
// start side and the form the end side. No photo: nothing generated, and nothing to wait for before the network.
// `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back).
export function SignInScreen({ afterSignInUrl }: { afterSignInUrl?: string } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-bg text-ink roomy:flex-row">
      <header className="relative flex min-h-[52dvh] flex-1 flex-col bg-wine-fill text-on-wine roomy:min-h-dvh">
        <div className="flex justify-end ps-safe-left pe-safe-right pt-safe-top">
          <LanguageSwitch onPick={rememberSignedOutLanguage} className="m-4 bg-black/20 [&_[aria-checked=false]]:text-on-wine/85" />
        </div>
        <h1 className="mt-auto px-6 pb-8 font-display text-6xl leading-none font-black text-balance tablet:px-10 tablet:pb-12 tablet:text-8xl">
          {tx.siteTitle}
        </h1>
      </header>

      <section className="flex flex-col px-6 pt-6 pb-safe-bottom roomy:w-md roomy:justify-center roomy:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-5 pb-8">
          <p className="text-lg leading-relaxed text-ink/70">{tx.signInTagline}</p>
          {isNativeApp
            ? <NativeSignIn />
            : <SignIn appearance={signInAppearance} forceRedirectUrl={afterSignInUrl} />}
        </div>
      </section>
    </main>
  )
}
