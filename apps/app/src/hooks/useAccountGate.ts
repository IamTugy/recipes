import { createContext, useContext } from 'react'
import { useAuth } from '@clerk/react'
import { useGuestMode } from '@/lib/guestMode'
import type { t } from '@/i18n'

// Why something needs an account, said in one line on the sign-in sheet.
export type AccountReason = keyof (typeof t)['en']['guestReason']

export const AccountGateContext = createContext<{ askToSignIn: (reason: AccountReason) => void }>({
  askToSignIn: () => undefined,
})

// For anything a guest can't do (review, favourite, add, edit, share, AI, notifications...). `allowed(reason)` is true
// for a signed-in person; for a guest it opens the sign-in sheet, which explains why and comes back to this screen.
//
//   onClick={() => { if (allowed('favorite')) toggleFavorite() }}
export function useAccountGate() {
  const { isSignedIn } = useAuth()
  const guestMode = useGuestMode()
  const { askToSignIn } = useContext(AccountGateContext)
  const isGuest = !isSignedIn && guestMode
  const allowed = (reason: AccountReason) => {
    if (isSignedIn) return true
    askToSignIn(reason)
    return false
  }
  return { isGuest, allowed }
}
