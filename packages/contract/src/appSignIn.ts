import { z } from 'zod'

// POST /api/auth/app-ticket: a one-time Clerk sign-in ticket for the user signed in on the website, handed to the
// Android app so it signs in as the same user (Clerk's `ticket` strategy).
export const appSignInTicketSchema = z.object({ ticket: z.string().min(1) })
export type AppSignInTicket = z.infer<typeof appSignInTicketSchema>

// A PKCE pair (RFC 7636, S256): the app keeps the verifier and sends only its challenge through the browser, so the
// app alone can claim the ticket the website parks under that challenge. Both are base64url, the challenge is the
// SHA-256 of the verifier.
export const appSignInChallengeSchema = z.string().regex(/^[\w-]{43}$/)
export const appSignInVerifierSchema = z.string().regex(/^[\w-]{43,128}$/)

// The website asks for the ticket with the app's challenge, and the API parks it for the app to claim.
export const appSignInTicketRequestSchema = z.object({ challenge: appSignInChallengeSchema.optional() })
export type AppSignInTicketRequest = z.infer<typeof appSignInTicketRequestSchema>

// POST /api/auth/app-ticket/claim: the app collects its ticket with the verifier when it comes back to the front,
// in case the browser never opened the app's link.
export const appSignInClaimSchema = z.object({ verifier: appSignInVerifierSchema })
export type AppSignInClaim = z.infer<typeof appSignInClaimSchema>
