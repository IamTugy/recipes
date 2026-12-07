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

export function useAuth() {
  return { isLoaded: true, isSignedIn: true, userId: previewUser.id, getToken }
}

export function useUser() {
  return { isLoaded: true, isSignedIn: true, user: previewUser }
}

export function useClerk() {
  return { signOut: async () => undefined, openUserProfile: () => undefined }
}

export function SignIn() {
  return null
}
