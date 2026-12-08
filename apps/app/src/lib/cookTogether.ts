import { ApiError } from './api'
export type {
  CookTogetherStatus, CookTogetherTaskStatus, CookTogetherParticipant, CookTogetherTask,
  CookTogetherParticipantProgress, CookTogetherProgress, CookTogetherRoom,
} from '@recipes/contract'
import { cookTogetherRoomSchema, type CookTogetherRoom } from '@recipes/contract'

async function request(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  getToken: () => Promise<string | null>,
  body?: unknown,
): Promise<unknown> {
  const token = await getToken()
  const res = await fetch(`/api/cook-together${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    let message = `Request to /cook-together${path} failed with ${res.status}`
    try {
      const data = await res.json() as { message?: string }
      if (typeof data.message === 'string') message = data.message
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status, message)
  }
  // A null body (getCurrent with no room) comes back as an empty response.
  const text = await res.text()
  const value: unknown = text ? JSON.parse(text) : null
  return value
}

const room = (data: Promise<unknown>): Promise<CookTogetherRoom> => data.then(value => cookTogetherRoomSchema.parse(value))

type GetToken = () => Promise<string | null>

const taskPath = ({ code, taskId, action }: { code: string; taskId: string; action: string }) =>
  `/${encodeURIComponent(code)}/tasks/${encodeURIComponent(taskId)}/${action}`

export const cookTogetherApi = {
  current: (getToken: GetToken) => request('GET', '/current', getToken).then(value => (value === null ? null : cookTogetherRoomSchema.parse(value))),
  get: (code: string, getToken: GetToken) => room(request('GET', `/${encodeURIComponent(code)}`, getToken)),
  create: (recipeId: string, getToken: GetToken) => room(request('POST', '', getToken, { recipeId })),
  join: (code: string, getToken: GetToken) => room(request('POST', `/${encodeURIComponent(code)}/join`, getToken)),
  leave: (code: string, getToken: GetToken) => request('POST', `/${encodeURIComponent(code)}/leave`, getToken),
  start: (code: string, getToken: GetToken) => room(request('POST', `/${encodeURIComponent(code)}/start`, getToken)),
  resplit: (code: string, getToken: GetToken) => room(request('POST', `/${encodeURIComponent(code)}/resplit`, getToken)),
  finish: (code: string, getToken: GetToken) => room(request('POST', `/${encodeURIComponent(code)}/finish`, getToken)),
  cancel: (code: string, getToken: GetToken) => request('DELETE', `/${encodeURIComponent(code)}`, getToken),
  claimTask: (code: string, taskId: string, getToken: GetToken) => room(request('POST', taskPath({ code, taskId, action: 'claim' }), getToken)),
  startTask: (code: string, taskId: string, getToken: GetToken) => room(request('POST', taskPath({ code, taskId, action: 'start' }), getToken)),
  completeTask: (code: string, taskId: string, getToken: GetToken) => room(request('POST', taskPath({ code, taskId, action: 'complete' }), getToken)),
  reopenTask: (code: string, taskId: string, getToken: GetToken) => room(request('POST', taskPath({ code, taskId, action: 'reopen' }), getToken)),
}

export function cookTogetherJoinUrl(code: string): string {
  return `${window.location.origin}/?cook=${encodeURIComponent(code)}`
}

// Pulls a join code out of a ?cook=CODE query string (share link / launch
// target), or null if there isn't one.
export function joinCodeFromSearch(search: string): string | null {
  const code = new URLSearchParams(search).get('cook')?.trim().toUpperCase()
  return code && /^[A-Z0-9]{6}$/.test(code) ? code : null
}

// Action responses and pushed changes can arrive out of order: a snapshot of the room on screen that is older (a lower
// revision) than the one shown is dropped. Another room, or no room, always replaces it.
export function isNewerRoom({ current, next }: { current: CookTogetherRoom | null; next: CookTogetherRoom | null }): boolean {
  return !next || !current || next.code !== current.code || next.revision >= current.revision
}
