import { SignIn } from '@clerk/react'
import { t } from '../../i18n'
import { useLanguage } from '../../hooks/useLanguage'
import pomegranateChicken from '../../assets/signin/pomegranate-chicken.jpg'
import sweetChallah from '../../assets/signin/sweet-challah.jpg'
import melonSalad from '../../assets/signin/asian-melon-salad.jpg'
import { signInAppearance } from './clerkAppearance'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from './NativeSignIn'
import { LanguageSwitch } from '../LanguageSwitch'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'

// The cookbook's front page (docs/DESIGN.md §0): its own food fills the top, the name sits on the photos in the book
// serif, and the sign-in sits below in the thumb zone. On a tablet or desktop the photos take the start side and the
// form the end side. `afterSignInUrl`: where Clerk goes once signed in (the app hand-off page uses it to come back).
export function SignInScreen({ afterSignInUrl }: { afterSignInUrl?: string } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <main className="flex min-h-dvh flex-col bg-bg text-ink roomy:flex-row">
      <header className="relative min-h-[52dvh] flex-1 overflow-hidden bg-surface roomy:min-h-dvh">
        <div aria-hidden className="absolute inset-0 grid grid-cols-[1.25fr_1fr] grid-rows-2 gap-1">
          <img src={pomegranateChicken} alt="" className="row-span-2 size-full object-cover" />
          <img src={sweetChallah} alt="" className="size-full object-cover" />
          <img src={melonSalad} alt="" className="size-full object-cover" />
        </div>
        {/* Photos stay photos: a scrim only where the title and the language switch sit on them. */}
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/70 via-black/0 via-45% to-black/25" />
        <div className="absolute inset-x-0 top-0 flex justify-end ps-safe-left pe-safe-right pt-safe-top">
          <LanguageSwitch onPick={rememberSignedOutLanguage} className="m-4 bg-black/45 backdrop-blur-md [&_[aria-checked=false]]:text-white/85" />
        </div>
        <h1 className="absolute inset-x-0 bottom-0 px-6 pb-6 font-display text-5xl leading-tight font-black text-white tablet:px-10 tablet:pb-10 tablet:text-6xl">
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
