import { useState } from 'react'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import type { AccountReason } from '@/hooks/useAccountGate'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { AccountSignIn } from './AccountSignIn'

// What a guest sees on tapping something that needs an account: one line on why, and the sign-in right there. After
// signing in the sheet closes over the same screen, now with the account.
export function SignInSheet({ reason, onClose }: { reason: AccountReason | null; onClose: () => void }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  // Keeps the last reason on screen while the sheet slides away.
  const [shown, setShown] = useState<AccountReason | null>(reason)
  if (reason !== null && reason !== shown) setShown(reason)

  return (
    <Drawer open={reason !== null} onOpenChange={open => { if (!open) onClose() }}>
      <DrawerContent dir={lang === 'he' ? 'rtl' : 'ltr'} className="pb-safe-bottom">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6 px-6 pb-8">
          <DrawerHeader className="gap-2 px-0 text-start">
            <DrawerTitle className="font-display text-2xl leading-tight font-bold text-ink">{tx.guestSignInTitle}</DrawerTitle>
            {shown && <p className="text-base text-ink/70">{tx.guestReason[shown]}</p>}
          </DrawerHeader>
          <AccountSignIn />
          <button type="button" onClick={onClose} className="h-12 rounded-full text-base font-medium text-ink/70 hover:text-ink">
            {tx.guestSignInLater}
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
