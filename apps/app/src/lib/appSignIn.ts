import { appSignInTicketSchema } from '@recipes/contract'
import { ApiError } from './api'

// A one-time ticket for the signed-in user, for the Android app to sign in with.
export async function fetchAppSignInTicket({ getToken }: { getToken: () => Promise<string | null> }): Promise<string> {
  const token = await getToken()
  const res = await fetch('/api/auth/app-ticket', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new ApiError(res.status, `Request to /auth/app-ticket failed with ${res.status}`)
  return appSignInTicketSchema.parse(await res.json()).ticket
}
