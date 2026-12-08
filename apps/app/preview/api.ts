import type { Connect, Plugin } from 'vite'
import { toGuestRecipe } from '@recipes/contract'
import { placeholderPhoto, previewRecipes, previewRevisions } from './recipes'

// `pnpm dev:preview`: the web app with a fake signed-in person (src/dev/fakeClerk.tsx) and this in-memory API, so
// every screen can be opened and screenshotted on a laptop with no Mongo, Redis or Clerk. Reads come from
// `recipes.ts`; writes answer OK and change nothing.

type Route = { pattern: RegExp; reply: (match: RegExpMatchArray) => unknown }

// Writes that hand back something the client reads; every other write answers {}.
const writes: Route[] = [
  { pattern: /^\/friends\/([^/]+)\/accept$/, reply: () => ({ status: 'friends' }) },
  { pattern: /^\/cook-sessions\/([^/]+)$/, reply: () => ({ sessionId: 'preview-session' }) },
]

// What the preview person and their friends cooked lately.
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const cook = (userId: string, name: string, h: number) => ({ userId, name, imageUrl: null, isMe: userId === 'user_preview', cookedAt: hoursAgo(h) })
const previewFriendsCooking = () => ({
  hasFriends: true,
  items: [
    { recipe: recipe('shakshuka'), cooks: [cook('user_preview', 'Noa Cohen', 20), cook('user_omer', 'Omer Katz', 30)] },
    { recipe: recipe('challah'), cooks: [cook('user_yael', 'Yael Ben-David', 50)] },
    { recipe: recipe('lentil-soup'), cooks: [cook('user_preview', 'Noa Cohen', 72)] },
    { recipe: recipe('malabi'), cooks: [cook('user_omer', 'Omer Katz', 90), cook('user_yael', 'Yael Ben-David', 100), cook('user_dana', 'Dana Levi', 120)] },
  ].filter(item => item.recipe),
})

// How the preview person stands with the people in the fixtures.
const previewFriendStatus: Record<string, string> = { user_dana: 'incoming', user_omer: 'friends', user_yael: 'friends', user_noam: 'requested' }

const recipe = (id: string) => previewRecipes.find(r => r.id === id) ?? null

const previewCollections = [
  { _id: 'col-shabbat', name: 'ארוחת שישי', recipeIds: ['challah', 'schnitzel', 'fattoush', 'malabi'] },
  { _id: 'col-weeknight', name: 'Weeknight dinners', recipeIds: ['shakshuka', 'lentil-soup', 'sabich'] },
  { _id: 'col-baking', name: 'Baking', recipeIds: [] },
]

// Two meals this week, so the planner shows filled and empty days.
const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA')
const previewMealPlan = () => [
  { id: 'meal-1', date: isoDay(0), recipeId: 'shakshuka', mealType: 'breakfast' },
  { id: 'meal-2', date: isoDay(0), recipeId: 'schnitzel', mealType: 'dinner' },
  { id: 'meal-3', date: isoDay(2), recipeId: 'lentil-soup', mealType: 'dinner' },
]

const reads: Route[] = [
  { pattern: /^\/collections\/?$/, reply: () => previewCollections },
  { pattern: /^\/meal-plan\/?$/, reply: () => previewMealPlan() },
  { pattern: /^\/recipes\/?$/, reply: () => previewRecipes.filter(r => r.publishedRevision != null) },
  { pattern: /^\/recipes\/(trending|following)$/, reply: () => previewRecipes.slice(0, 5) },
  { pattern: /^\/recipes\/friends-cooking$/, reply: () => previewFriendsCooking() },
  { pattern: /^\/recipes\/mine$/, reply: () => previewRecipes.filter(r => r.ownerId === 'user_preview') },
  { pattern: /^\/recipes\/(submissions|pending|disputes)$/, reply: () => [] },
  {
    pattern: /^\/recipes\/chef\/([^/]+)$/,
    reply: ([, owner]) => ({
      userId: owner,
      name: owner === 'user_preview' ? 'Noa Cohen' : 'Dana Levi',
      imageUrl: null,
      recipes: previewRecipes.filter(r => r.ownerId === owner),
      followerCount: 12,
    }),
  },
  { pattern: /^\/recipes\/([^/]+)\/revisions$/, reply: ([, id]) => previewRevisions({ id }) },
  { pattern: /^\/recipes\/([^/]+)$/, reply: ([, id]) => recipe(id) },
  { pattern: /^\/favorites$/, reply: () => previewRecipes.slice(1, 3).map(r => r.id) },
  { pattern: /^\/ratings\/([^/]+)\/distribution$/, reply: () => ({ 5: 20, 4: 8, 3: 2, 2: 1, 1: 1 }) },
  { pattern: /^\/ratings\/([^/]+)\/mine$/, reply: () => null },
  { pattern: /^\/ratings\/([^/]+)\/reviews$/, reply: () => [] },
  { pattern: /^\/users\/me\/preferences$/, reply: () => ({}) },
  { pattern: /^\/notifications\/unread-count$/, reply: () => ({ count: 2 }) },
  {
    pattern: /^\/ranking\/leaderboard$/,
    reply: () => [
      { userId: 'user_dana', name: 'Dana Levi', points: 310, rank: 1 },
      { userId: 'user_omer', name: 'Omer Katz', points: 245, rank: 2 },
      { userId: 'user_yael', name: 'Yael Ben-David', points: 180, rank: 3 },
      { userId: 'user_preview', name: 'Noa Cohen', points: 120, rank: 4 },
      { userId: 'user_ido', name: 'Ido Shapira', points: 75, rank: 5 },
    ],
  },
  {
    pattern: /^\/users\/search$/,
    reply: () => [
      { userId: 'user_dana', name: 'Dana Levi', imageUrl: null },
      { userId: 'user_omer', name: 'Omer Katz', imageUrl: null },
    ],
  },
  { pattern: /^\/follows\/([^/]+)\/status$/, reply: () => ({ following: false, followerCount: 12 }) },
  {
    pattern: /^\/feature-requests\/?$/,
    reply: () => [
      { number: 42, title: 'Scale a recipe by the eggs I have', body: 'Let me type how many eggs I have and scale everything else to match.', htmlUrl: 'https://github.com', state: 'open', labels: [], createdAt: '2026-12-05T09:00:00Z', submittedBy: 'user_preview', denialReason: null },
      { number: 37, title: 'Hebrew voice for cook mode', body: 'Read each step aloud while I cook.', htmlUrl: 'https://github.com', state: 'open', labels: ['claude-pr-open'], createdAt: '2026-11-28T18:00:00Z', submittedBy: 'user_3', denialReason: null },
    ],
  },
  {
    pattern: /^\/notifications\/?$/,
    reply: () => [
      { id: 'n0', type: 'friend_request', actorId: 'user_dana', actorName: 'Dana Levi', actorImageUrl: null, recipeId: null, read: false, createdAt: new Date(Date.now() - 40 * 60_000).toISOString() },
      { id: 'n1', type: 'new_rating', actorId: 'user_3', actorName: 'Dana Levi', actorImageUrl: null, recipeId: 'shakshuka', read: false, createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString() },
      { id: 'n2', type: 'new_follower', actorId: 'user_6', actorName: 'Omer Katz', actorImageUrl: null, recipeId: null, read: false, createdAt: new Date(Date.now() - 26 * 3_600_000).toISOString() },
      { id: 'n3', type: 'new_follower', actorId: 'user_9', actorName: 'Yael Ben-David', actorImageUrl: null, recipeId: null, read: true, createdAt: new Date(Date.now() - 6 * 86_400_000).toISOString() },
    ],
  },
  {
    pattern: /^\/friends\/?$/,
    reply: () => ({
      friends: [{ userId: 'user_omer', name: 'Omer Katz', imageUrl: null }, { userId: 'user_yael', name: 'Yael Ben-David', imageUrl: null }],
      incoming: [{ userId: 'user_dana', name: 'Dana Levi', imageUrl: null }],
      outgoing: [{ userId: 'user_noam', name: 'Noam Shalev', imageUrl: null }],
    }),
  },
  { pattern: /^\/friends\/([^/]+)\/status$/, reply: ([, id]) => ({ status: previewFriendStatus[id] ?? 'none' }) },
  { pattern: /^\/ranking\/me$/, reply: () => ({ points: 120, rank: 4 }) },
  {
    pattern: /^\/cook-history\/stats$/,
    reply: () => ({
      totalRecipesCooked: 6,
      totalCooks: 14,
      totalTimeSpentSeconds: 41_400,
      cooksByMonth: [{ month: '2026-08', count: 2 }, { month: '2026-09', count: 3 }, { month: '2026-10', count: 1 }, { month: '2026-11', count: 5 }, { month: '2026-12', count: 3 }],
      mostCooked: [{ recipeId: 'shakshuka', recipeTitle: 'שקשוקה', count: 5 }, { recipeId: 'challah', recipeTitle: 'חלה קלועה בשש', count: 3 }, { recipeId: 'lentil-soup', recipeTitle: 'מרק עדשים כתומות', count: 2 }],
    }),
  },
  {
    pattern: /^\/cook-history\/?$/,
    reply: () => [
      { recipeId: 'shakshuka', recipeTitle: 'שקשוקה', finishedAt: '2026-12-06T08:40:00Z', totalDurationSeconds: 1_980 },
      { recipeId: 'challah', recipeTitle: 'חלה קלועה בשש', finishedAt: '2026-12-05T11:10:00Z', totalDurationSeconds: 8_100 },
      { recipeId: 'lentil-soup', recipeTitle: 'מרק עדשים כתומות', finishedAt: '2026-12-02T17:30:00Z', totalDurationSeconds: 2_700 },
    ],
  },
  { pattern: /^\/follows\/([^/]+)\/status$/, reply: () => ({ following: false }) },
  { pattern: /^\/notes\/([^/]+)$/, reply: () => null },
  { pattern: /^\/push\/vapid-public-key$/, reply: () => ({ key: '' }) },
  { pattern: /^\/cook-together\/current$/, reply: () => null },
  { pattern: /^\/cook-sessions\/(current|active\/[^/]+)$/, reply: () => null },
  { pattern: /^\/cook-sessions\/reminders$/, reply: () => [] },
]

const send = ({ res, status, body }: { res: Parameters<Connect.NextHandleFunction>[1]; status: number; body: unknown }) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

// As the real API: without a token only the published cookbook can be read (the app's guest mode).
const guestReadable = [/^\/recipes\/?$/, /^\/recipes\/trending$/, /^\/recipes\/(?!mine$|pending$|following$|friends-cooking$|submissions$|disputes$)[^/]+$/]

const api: Connect.NextHandleFunction = (req, res) => {
  const path = new URL(req.url ?? '/', 'http://preview').pathname
  const guest = !req.headers.authorization
  if (guest && !(req.method === 'GET' && guestReadable.some(pattern => pattern.test(path)))) {
    console.warn(`[preview api] 401 for a guest: ${req.method} ${path}`)
    return send({ res, status: 401, body: { message: 'Missing bearer token' } })
  }
  // Asking and removing share a path; the method says which.
  const friend = req.method !== 'GET' && path.match(/^\/friends\/([^/]+)$/)
  if (friend) {
    const asked = previewFriendStatus[friend[1]] === 'incoming' ? 'friends' : 'requested'
    const status = req.method === 'DELETE' ? 'none' : asked
    return send({ res, status: 200, body: { status } })
  }
  const hit = (req.method === 'GET' ? reads : writes).flatMap(route => {
    const match = path.match(route.pattern)
    return match ? [route.reply(match)] : []
  })
  // A guest gets the API's guest view: public fields only.
  const asGuest = (body: unknown) => Array.isArray(body) ? body.map(recipe => toGuestRecipe({ recipe })) : toGuestRecipe({ recipe: body as Record<string, unknown> })
  if (hit.length > 0) return send({ res, status: 200, body: guest ? asGuest(hit[0]) : hit[0] })
  if (req.method !== 'GET') return send({ res, status: 200, body: {} })
  // Any other list (jobs, meal plan, history, notifications...) starts empty.
  console.info(`[preview api] no fixture for GET ${path}, answering []`)
  return send({ res, status: 200, body: [] })
}

const photos: Connect.NextHandleFunction = (req, res) => {
  const hue = Number(req.url?.match(/(\d+)\.svg/)?.[1] ?? 30)
  res.setHeader('Content-Type', 'image/svg+xml')
  res.end(placeholderPhoto({ hue }))
}

export function previewApi(): Plugin {
  return {
    name: 'recipes-preview-api',
    configureServer(server) {
      server.middlewares.use('/api', api)
      server.middlewares.use('/preview-photos', photos)
    },
  }
}
