import { Lock } from 'lucide-react'
import type { AccountReason } from '@/hooks/useAccountGate'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { AccountSignIn } from './AccountSignIn'

// In place of a screen that is only someone's own (their cookbook, plans, history, people): why, and the sign-in.
// Signing in shows that screen right here.
export function GuestGatePage({ reason }: { reason: AccountReason }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-8 px-6 pt-24 pb-24 roomy:pt-28">
      <header className="flex flex-col items-start gap-4">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-wine/12 text-wine">
          <Lock className="size-6" />
        </span>
        <h1 className="font-display text-3xl leading-tight font-bold text-ink">{tx.guestSignInTitle}</h1>
        <p className="text-base text-ink/70">{tx.guestReason[reason]}</p>
      </header>
      <AccountSignIn />
    </div>
  )
}
