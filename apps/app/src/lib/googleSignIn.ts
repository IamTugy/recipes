import { invoke } from '@tauri-apps/api/core'
import { z } from 'zod'

// The web OAuth client of Clerk's Google connection (Clerk shows it as the Google One Tap client). Android's
// Credential Manager issues the ID token for this client, which is what Clerk checks. Public, not a secret.
export const GOOGLE_WEB_CLIENT_ID = '1063828463368-d8opc24pufvk84drjd2461ii9iourj27.apps.googleusercontent.com'

const resultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), idToken: z.string().min(1) }),
  // Apps up to 1.4.0 send no message, so a sheet the person closed can't be told from a failure after the pick.
  z.object({ status: z.literal('cancelled'), message: z.string().optional() }),
  z.object({ status: z.literal('no-account') }),
  z.object({ status: z.literal('error'), message: z.string() }),
])

// 'unsupported': an app built before native sign-in, which only has the browser.
export type GoogleSignInResult = z.infer<typeof resultSchema> | { status: 'unsupported' }

// Android's own "Sign in with Google" sheet (GoogleSignInPlugin.kt): the phone's Google accounts, no browser.
// Never throws: a failed call or an answer of the wrong shape is an 'error', so the caller always falls back.
export async function nativeGoogleSignIn(): Promise<GoogleSignInResult> {
  try {
    const answer: unknown = await invoke('plugin:google-sign-in|sign_in', { clientId: GOOGLE_WEB_CLIENT_ID })
    const parsed = resultSchema.safeParse(answer)
    return parsed.success ? parsed.data : { status: 'error', message: `Unexpected answer: ${JSON.stringify(answer)}` }
  } catch (error) {
    if (String(error).includes('google-sign-in')) return { status: 'unsupported' }
    return { status: 'error', message: `Plugin call failed: ${String(error)}` }
  }
}

// Credential Manager reports both "the person closed the sheet" and "Google refused after the account was picked"
// as a cancellation. Only the first says so in its message ("[16] Cancelled by user."); the second reads
// like "[16] Account reauth failed.", which is what a missing Android OAuth client for this package and signing
// certificate gives. Anything that isn't plainly the person closing the sheet counts as a failure.
export function closedByPerson({ message }: { message?: string }): boolean {
  return message !== undefined && /cancell?ed by (the )?user/i.test(message) && !/reauth/i.test(message)
}

const clerkErrorSchema = z.object({
  errors: z.array(z.object({ code: z.string(), longMessage: z.string().optional(), message: z.string().optional() })).min(1),
})

// A short, loggable reason for a failed Clerk call: Clerk's error code when it sent one, else the error itself.
export function clerkFailureReason({ error }: { error: unknown }): string {
  const parsed = clerkErrorSchema.safeParse(error)
  if (!parsed.success) return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  const [first] = parsed.data.errors
  return `Clerk ${first.code}: ${first.longMessage ?? first.message ?? ''}`.trim()
}
