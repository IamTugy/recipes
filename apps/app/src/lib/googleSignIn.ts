import { invoke } from '@tauri-apps/api/core'
import { z } from 'zod'

// The web OAuth client of Clerk's Google connection (Clerk shows it as the Google One Tap client). Android's
// Credential Manager issues the ID token for this client, which is what Clerk checks. Public, not a secret.
export const GOOGLE_WEB_CLIENT_ID = '1063828463368-d8opc24pufvk84drjd2461ii9iourj27.apps.googleusercontent.com'

const resultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), idToken: z.string().min(1) }),
  z.object({ status: z.literal('cancelled') }),
  z.object({ status: z.literal('no-account') }),
  z.object({ status: z.literal('error'), message: z.string() }),
])

// 'unsupported': an app built before native sign-in, which only has the browser.
export type GoogleSignInResult = z.infer<typeof resultSchema> | { status: 'unsupported' }

// Android's own "Sign in with Google" sheet (GoogleSignInPlugin.kt): the phone's Google accounts, no browser.
export async function nativeGoogleSignIn(): Promise<GoogleSignInResult> {
  try {
    return resultSchema.parse(await invoke('plugin:google-sign-in|sign_in', { clientId: GOOGLE_WEB_CLIENT_ID }))
  } catch (error) {
    if (String(error).includes('google-sign-in')) return { status: 'unsupported' }
    throw error
  }
}
