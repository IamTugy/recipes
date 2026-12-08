import { useSyncExternalStore } from 'react'
import { useAuth } from '@clerk/react'
import { z } from 'zod'

// "Continue without an account": a flag on this device that lets the signed-out person into the app as a guest
// (browse, search, open and cook recipes, keep a shopping list here). Signing in clears it; signing out shows the
// sign-in screen again.
const STORAGE_KEY = 'guest-mode'
const stored = z.literal('1').nullable().catch(null)
const listeners = new Set<() => void>()

function readGuestMode(): boolean {
  try {
    return stored.parse(localStorage.getItem(STORAGE_KEY)) === '1'
  } catch {
    return false
  }
}

export function setGuestMode({ on }: { on: boolean }) {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // localStorage unavailable: guest mode lasts until the page reloads
  }
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useGuestMode(): boolean {
  return useSyncExternalStore(subscribe, readGuestMode)
}

// Signed in, or a guest: either may read the published cookbook.
export function useCanReadCookbook(): boolean {
  const { isSignedIn } = useAuth()
  const guestMode = useGuestMode()
  return !!isSignedIn || guestMode
}
