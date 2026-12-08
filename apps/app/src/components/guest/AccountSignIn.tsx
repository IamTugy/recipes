import { SignIn } from '@clerk/react'
import { isNativeApp } from '@/lib/nativeApp'
import { NativeSignIn } from '../auth/NativeSignIn'
import { signInAppearance } from '../auth/clerkAppearance'

// The sign-in form a guest meets inside the app (the sign-in sheet, a page that needs an account). Signing in keeps
// the screen it was opened from: the website comes back to this address, the Android app stays where it is.
export function AccountSignIn() {
  return isNativeApp
    ? <NativeSignIn stayHere />
    : <SignIn appearance={signInAppearance} routing="hash" forceRedirectUrl={window.location.href} signUpForceRedirectUrl={window.location.href} />
}
