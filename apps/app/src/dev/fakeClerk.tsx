// Stand-in for `@clerk/react` in `pnpm dev:preview` (vite.config.ts aliases it in that mode only): a person who is
// always signed in, so every signed-in screen renders locally against the fixture API in `preview/`.
// Never part of a production build.

const previewUser = {
  id: 'user_preview',
  fullName: 'Noa Cohen',
  username: 'noa',
  imageUrl: '',
  primaryEmailAddress: { emailAddress: 'noa@example.com' },
}


export function ClerkProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

// `localStorage.previewSignedOut = '1'` (or opening any page with `?previewSignedOut=1`, handy in the Android app's
// WebView) shows the signed-out screens, for checking the sign-in design.
const signedOutParam = new URLSearchParams(window.location.search).get('previewSignedOut')
if (signedOutParam) localStorage.setItem('previewSignedOut', signedOutParam)
const signedIn = () => localStorage.getItem('previewSignedOut') !== '1'
// Signed out (a guest), there is no token, so the preview API answers only what a guest may read.
const getToken = async () => (signedIn() ? 'preview-token' : null)

// Signing in, as the app's native Google sign-in and ticket hand-off do it: any token signs the preview user back in.
const signInAgain = async () => {
  localStorage.removeItem('previewSignedOut')
  window.location.assign('/')
}

export function useAuth() {
  return { isLoaded: true, isSignedIn: signedIn(), userId: signedIn() ? previewUser.id : null, getToken }
}

export function useUser() {
  return { isLoaded: true, isSignedIn: signedIn(), user: signedIn() ? previewUser : null }
}

export function useClerk() {
  return {
    signOut: async () => undefined,
    openUserProfile: () => undefined,
    user: signedIn() ? previewUser : null,
    client: { signIn: { create: async () => ({ createdSessionId: 'preview' }) } },
    authenticateWithGoogleOneTap: async () => ({ status: 'complete', createdSessionId: 'preview' }),
    setActive: signInAgain,
  }
}

// A stand-in for Clerk's form with the same parts (Google, a divider, email, continue), so the screen around it can be
// laid out and checked.
export function SignIn() {
  return (
    <div className="flex flex-col gap-4">
      <button type="button" className="h-14 rounded-full border border-tint/10 bg-card text-base font-medium text-ink">Google</button>
      <div className="flex items-center gap-3 text-sm text-ink/50"><span className="h-px flex-1 bg-tint/10" />or<span className="h-px flex-1 bg-tint/10" /></div>
      <input aria-label="Email" placeholder="name@example.com" className="h-14 rounded-2xl border border-tint/10 bg-card px-4 text-base" />
      <button type="button" className="h-14 rounded-full bg-wine-fill text-base font-semibold text-on-wine">Continue</button>
    </div>
  )
}
