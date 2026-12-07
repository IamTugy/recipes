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

const getToken = async () => 'preview-token'

export function ClerkProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

// `localStorage.previewSignedOut = '1'` shows the signed-out screens, for checking the sign-in design.
const signedIn = () => localStorage.getItem('previewSignedOut') !== '1'

export function useAuth() {
  return { isLoaded: true, isSignedIn: signedIn(), userId: previewUser.id, getToken }
}

export function useUser() {
  return { isLoaded: true, isSignedIn: true, user: previewUser }
}

export function useClerk() {
  return { signOut: async () => undefined, openUserProfile: () => undefined }
}

// A stand-in for Clerk's form with the same parts (Google, a divider, email, continue), so the screen around it can be
// laid out and checked.
export function SignIn() {
  return (
    <div className="flex flex-col gap-4">
      <button type="button" className="h-14 rounded-full border border-tint/10 bg-card text-base font-medium text-ink">Google</button>
      <div className="flex items-center gap-3 text-sm text-ink/50"><span className="h-px flex-1 bg-tint/10" />or<span className="h-px flex-1 bg-tint/10" /></div>
      <input aria-label="Email" placeholder="name@example.com" className="h-14 rounded-2xl border border-tint/10 bg-card px-4 text-base" />
      <button type="button" className="h-14 rounded-full bg-cobalt text-base font-semibold text-on-cobalt">Continue</button>
    </div>
  )
}
