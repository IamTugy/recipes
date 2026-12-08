import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
import { z } from 'zod'
import { apiFetch } from '../lib/api'

// Friends, Instagram style: you ask, they accept. Friends see what each other cooks.
export const friendStatusSchema = z.enum(['none', 'requested', 'incoming', 'friends'])
export type FriendStatus = z.infer<typeof friendStatusSchema>

const personSchema = z.object({ userId: z.string(), name: z.string().nullable(), imageUrl: z.string().nullable() })
export type FriendPerson = z.infer<typeof personSchema>
const overviewSchema = z.object({ friends: z.array(personSchema), incoming: z.array(personSchema), outgoing: z.array(personSchema) })
export type FriendsOverview = z.infer<typeof overviewSchema>
const statusReply = z.object({ status: friendStatusSchema })

type FriendAction = 'request' | 'accept' | 'remove'

// Sends one change and answers the new status, or null when it failed.
export async function changeFriendship({ userId, action, getToken }: {
  userId: string
  action: FriendAction
  getToken: () => Promise<string | null>
}): Promise<FriendStatus | null> {
  const token = await getToken()
  const path = action === 'accept' ? `/api/friends/${userId}/accept` : `/api/friends/${userId}`
  const res = await fetch(path, {
    method: action === 'remove' ? 'DELETE' : 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) return null
  const parsed = statusReply.safeParse(await res.json().catch(() => null))
  return parsed.success ? parsed.data.status : null
}

// How the viewer stands with one person, and the moves from there.
export function useFriendStatus({ userId }: { userId: string | undefined }) {
  const { getToken, isLoaded, isSignedIn, userId: currentUserId } = useAuth()
  const [status, setStatus] = useState<FriendStatus>('none')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return
    let cancelled = false
    apiFetch<unknown>(`/friends/${userId}/status`, getToken)
      .then(data => {
        const parsed = statusReply.safeParse(data)
        if (!cancelled && parsed.success) setStatus(parsed.data.status)
      })
      .catch(() => { /* the button stays at "Add friend" */ })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [isLoaded, isSignedIn, userId, getToken])

  const act = useCallback(async ({ action }: { action: FriendAction }) => {
    if (!userId || !isSignedIn) return
    setBusy(true)
    const next = await changeFriendship({ userId, action, getToken })
    if (next) setStatus(next)
    setBusy(false)
  }, [userId, isSignedIn, getToken])

  return { status, act, loading: loading || !isLoaded, busy, isSelf: !!currentUserId && currentUserId === userId }
}

// Everyone the viewer has to do with: friends, requests to them, requests they sent.
export function useFriendsOverview() {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const [overview, setOverview] = useState<FriendsOverview>({ friends: [], incoming: [], outgoing: [] })
  const [loading, setLoading] = useState(true)

  const reload = useCallback(() => {
    if (!isSignedIn) return
    apiFetch<unknown>('/friends', getToken)
      .then(data => {
        const parsed = overviewSchema.safeParse(data)
        if (parsed.success) setOverview(parsed.data)
      })
      .catch(() => { /* an empty list says the same */ })
      .finally(() => setLoading(false))
  }, [isSignedIn, getToken])

  useEffect(() => {
    if (isLoaded) reload()
  }, [isLoaded, reload])

  return { overview, loading: loading && !!isSignedIn, reload }
}
