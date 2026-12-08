import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/react'
import { match } from 'ts-pattern'
import { ApiError } from '../lib/api'
import { cookTogetherApi, isNewerRoom, joinCodeFromSearch, type CookTogetherRoom } from '../lib/cookTogether'
import { startCookTogetherLive } from '../lib/cookTogetherLive'
import { readCookTogetherStream } from '../lib/cookTogetherStream'
import { useLanguage } from './useLanguage'
import { useToast } from './useToast'
import { t } from '../i18n'

const isGone = (err: unknown) => err instanceof ApiError && (err.status === 404 || err.status === 403)

const documentVisibility = {
  isVisible: () => document.visibilityState === 'visible',
  onVisibilityChange: (listener: () => void) => {
    document.addEventListener('visibilitychange', listener)
    return () => document.removeEventListener('visibilitychange', listener)
  },
}

// Global, App.tsx-owned cook-together room - same idea as useCookSession: one
// instance for the whole app so the Nav button, the recipe page and the
// panel all see the same room. The server owns everything (plan, estimates,
// who does what); this hook keeps a fresh copy, pushed by the server the
// moment anything changes, and sends actions.
export function useCookTogether() {
  const { getToken, userId, isSignedIn } = useAuth()
  const { lang } = useLanguage()
  const { showToast } = useToast()
  const tx = t[lang]

  const [room, setRoom] = useState<CookTogetherRoom | null>(null)
  // When the current `room` snapshot arrived, on THIS device's clock - the
  // panel counts the ETA down from it, which stays right even if the
  // device clock disagrees with the server's.
  const [receivedAt, setReceivedAt] = useState(() => Date.now())
  const [panelOpen, setPanelOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const roomRef = useRef<CookTogetherRoom | null>(null)

  const adopt = useCallback((next: CookTogetherRoom | null) => {
    if (!isNewerRoom({ current: roomRef.current, next })) return
    roomRef.current = next
    setRoom(next)
    setReceivedAt(Date.now())
  }, [])

  // The live connection outlives renders; it reads these through refs.
  const getTokenRef = useRef(getToken)
  const onRoomEndedRef = useRef(() => {})
  useEffect(() => {
    getTokenRef.current = getToken
    onRoomEndedRef.current = () => {
      adopt(null)
      setPanelOpen(false)
      showToast(tx.ctRoomEnded, 'info')
    }
  })

  const reportError = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      if (err.status === 404) return showToast(tx.ctRoomNotFound, 'error')
      if (err.status === 409) return showToast(tx.ctConflict, 'error')
      if (err.status === 400 || err.status === 403) return showToast(err.message, 'error')
    }
    showToast(tx.ctGenericError, 'error')
  }, [showToast, tx])

  // Runs a room-returning action, adopting its result. Resolves to whether it worked.
  const run = useCallback(async (action: () => Promise<CookTogetherRoom>): Promise<boolean> => {
    setBusy(true)
    try {
      adopt(await action())
      return true
    } catch (err) {
      reportError(err)
      return false
    } finally {
      setBusy(false)
    }
  }, [adopt, reportError])

  // Pick up a room the user is already in (reload, another device).
  useEffect(() => {
    if (!isSignedIn || !userId) return
    let cancelled = false
    cookTogetherApi.current(getToken).then(current => {
      if (!cancelled && current) adopt(current)
    }).catch(() => { /* best-effort - no room found is fine */ })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getToken is a new function every render; this must only re-run when the signed-in user changes
  }, [isSignedIn, userId, adopt])

  const code = room?.code

  // While in a room: the server pushes every change (see cookTogetherLive for
  // reconnects, the background and the fallback poll).
  useEffect(() => {
    if (!code) return
    const getTokenLatest = () => getTokenRef.current()
    const isThisRoom = () => roomRef.current?.code === code
    return startCookTogetherLive({
      stream: ({ onRoom, onEnded, signal }) => readCookTogetherStream({
        code,
        getToken: getTokenLatest,
        signal,
        onEvent: event => match(event)
          .with({ type: 'room' }, ({ room: next }) => onRoom(next))
          .with({ type: 'ended' }, () => onEnded())
          .exhaustive(),
      }),
      poll: () => cookTogetherApi.get(code, getTokenLatest),
      onRoom: next => { if (isThisRoom()) adopt(next) },
      onEnded: () => { if (isThisRoom()) onRoomEndedRef.current() },
      isGone,
      ...documentVisibility,
    })
  }, [code, adopt])

  const join = useCallback(async (code: string): Promise<boolean> => {
    const ok = await run(() => cookTogetherApi.join(code.trim().toUpperCase(), getToken))
    if (ok) setPanelOpen(true)
    return ok
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getToken is a new function every render
  }, [run])

  // A share link (?cook=CODE) joins straight away once signed in.
  const joinFromSearch = useCallback((search: string) => {
    const code = joinCodeFromSearch(search)
    if (!code) return false
    void join(code)
    return true
  }, [join])

  useEffect(() => {
    if (!isSignedIn) return
    if (joinFromSearch(window.location.search)) {
      const params = new URLSearchParams(window.location.search)
      params.delete('cook')
      const search = params.toString()
      window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`)
    }
  }, [isSignedIn, joinFromSearch])

  return {
    room, receivedAt, panelOpen, busy,
    openPanel: () => setPanelOpen(true),
    closePanel: () => setPanelOpen(false),
    join,
    joinFromSearch,
    create: async (recipeId: string): Promise<boolean> => {
      const ok = await run(() => cookTogetherApi.create(recipeId, getToken))
      if (ok) setPanelOpen(true)
      return ok
    },
    start: () => code ? run(() => cookTogetherApi.start(code, getToken)) : Promise.resolve(false),
    resplit: () => code ? run(() => cookTogetherApi.resplit(code, getToken)) : Promise.resolve(false),
    finish: () => code ? run(() => cookTogetherApi.finish(code, getToken)) : Promise.resolve(false),
    startTask: (taskId: string) => code ? run(() => cookTogetherApi.startTask(code, taskId, getToken)) : Promise.resolve(false),
    completeTask: (taskId: string) => code ? run(() => cookTogetherApi.completeTask(code, taskId, getToken)) : Promise.resolve(false),
    claimTask: (taskId: string) => code ? run(() => cookTogetherApi.claimTask(code, taskId, getToken)) : Promise.resolve(false),
    reopenTask: (taskId: string) => code ? run(() => cookTogetherApi.reopenTask(code, taskId, getToken)) : Promise.resolve(false),
    leave: async () => {
      if (!code) return
      setBusy(true)
      try {
        await cookTogetherApi.leave(code, getToken)
        adopt(null)
        setPanelOpen(false)
      } catch (err) {
        reportError(err)
      } finally {
        setBusy(false)
      }
    },
    cancel: async () => {
      if (!code) return
      setBusy(true)
      try {
        await cookTogetherApi.cancel(code, getToken)
        adopt(null)
        setPanelOpen(false)
      } catch (err) {
        reportError(err)
      } finally {
        setBusy(false)
      }
    },
  }
}
