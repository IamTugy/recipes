import { appSignInTicketSchema } from '@recipes/contract'
import { ApiError } from './api'

// A one-time ticket for the signed-in user, for the Android app to sign in with. With the app's challenge the API
// also parks it for the app to claim.
export async function fetchAppSignInTicket({ getToken, challenge }: {
  getToken: () => Promise<string | null>
  challenge?: string
}): Promise<string> {
  const token = await getToken()
  const res = await fetch('/api/auth/app-ticket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(challenge ? { challenge } : {}),
  })
  if (!res.ok) throw new ApiError(res.status, `Request to /auth/app-ticket failed with ${res.status}`)
  return appSignInTicketSchema.parse(await res.json()).ticket
}

// The ticket the website parked for this app, or null while there is none (sign-in not finished in the tab).
export async function claimAppSignInTicket({ verifier }: { verifier: string }): Promise<string | null> {
  const res = await fetch('/api/auth/app-ticket/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verifier }),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new ApiError(res.status, `Request to /auth/app-ticket/claim failed with ${res.status}`)
  return appSignInTicketSchema.parse(await res.json()).ticket
}
