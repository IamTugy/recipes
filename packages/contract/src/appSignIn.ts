import { z } from 'zod'

// POST /api/auth/app-ticket: a one-time Clerk sign-in ticket for the user signed in on the website, handed to the
// Android app through a deep link so it signs in as the same user (Clerk's `ticket` strategy).
export const appSignInTicketSchema = z.object({ ticket: z.string().min(1) })
export type AppSignInTicket = z.infer<typeof appSignInTicketSchema>
