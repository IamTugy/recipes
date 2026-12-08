import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
import { apiFetch } from '../lib/api'
import type { Recipe } from '../types'

export type FriendCook = { userId: string; name: string | null; imageUrl: string | null; isMe: boolean; cookedAt: string }
export type FriendsCookingItem = { recipe: Recipe; cooks: FriendCook[] }
type FriendsCooking = { hasFriends: boolean; items: FriendsCookingItem[] }

// What the viewer and their friends cooked lately, with who cooked each recipe. Signed out there is nothing to show.
export function useFriendsCooking() {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const [data, setData] = useState<FriendsCooking>({ hasFriends: false, items: [] })
  const [fetched, setFetched] = useState(false)

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    let cancelled = false
    apiFetch<FriendsCooking>('/recipes/friends-cooking', getToken)
      .then(reply => { if (!cancelled) setData(reply) })
      .catch(() => { /* the section shows its "add friends" state */ })
      .finally(() => { if (!cancelled) setFetched(true) })
    return () => { cancelled = true }
  }, [isLoaded, isSignedIn, getToken])

  // Signed out there is nothing to wait for.
  const loading = !isLoaded || (!!isSignedIn && !fetched)
  return { ...data, loading, signedIn: !!isSignedIn }
}
