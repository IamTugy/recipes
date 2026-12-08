// Real offline support: cache the app shell (HTML/JS/CSS/manifest) and any
// recipe data + photos the user has actually looked at, so recipes stay
// readable without a connection. Bump the cache names below whenever the
// caching strategy changes, to drop stale entries from returning users.
const SHELL_CACHE = 'shell-v6'
const RUNTIME_CACHE = 'runtime-v2'
const SHELL_URLS = ['/', '/manifest.webmanifest', '/favicon.png']

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  )
})

// Replacing an older worker (its caches are still here): reload the pages it served. An old worker can keep showing
// an old build in a browser that seldom navigates (a phone's Chrome tab); the new page then loads the current site.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const stale = (await caches.keys()).filter(key => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
    await Promise.all(stale.map(key => caches.delete(key)))
    await self.clients.claim()
    if (stale.length === 0) return
    const windows = await self.clients.matchAll({ type: 'window' })
    await Promise.all(windows.map(client => client.navigate(client.url).catch(() => undefined)))
  })())
})

self.addEventListener('push', event => {
  if (!event.data) return
  let payload
  try { payload = event.data.json() } catch { payload = { title: 'Timer done', body: event.data.text() } }
  event.waitUntil(
    self.registration.showNotification(payload.title ?? 'Timer done', {
      body: payload.body,
      icon: '/favicon.png',
      tag: 'timer-done',
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      const existing = clientList.find(c => 'focus' in c)
      if (existing) return existing.focus()
      return self.clients.openWindow('/')
    })
  )
})

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch (err) {
    const cached = await cache.match(request)
    if (cached) return cached
    throw err
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached

  const response = await fetch(request)
  // Opaque (no-cors, cross-origin) responses report ok:false but are still
  // valid to cache - that's how third-party recipe photos get stored.
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // /share/* is a real server route (ShareController) that serves crawler
  // meta tags and its own redirect for a specific recipe - it must hit the
  // network untouched. Rewriting it to '/' here served the bare SPA shell
  // instead, with no ?share= query for the app to read, so a shared link
  // silently landed on Home instead of the recipe.
  if (request.mode === 'navigate' && !url.pathname.startsWith('/share/')) {
    // Every app path (/recipes/abc, /my-recipes) is the same single-page
    // shell, so navigations are served the precached '/' document.
    // Revalidated with the server, never taken from the browser's HTTP cache: that copy can be an old build.
    event.respondWith(networkFirst(new Request('/', { cache: 'no-cache' }), SHELL_CACHE))
    return
  }

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/assets/')) {
      // Vite fingerprints build output by content hash, so a given URL's
      // content never changes - safe to serve straight from cache.
      event.respondWith(cacheFirst(request, SHELL_CACHE))
      return
    }

    if (url.pathname.startsWith('/api/recipes') || url.pathname.startsWith('/api/favorites')) {
      event.respondWith(networkFirst(request, RUNTIME_CACHE))
      return
    }

    if (url.pathname === '/api/share/image') {
      // Every hosted recipe photo (not just third-party ones below) is
      // served through this resize proxy - response is content-immutable
      // per (src, width) query pair, so it's safe and worth caching the
      // same way. Without this, switching views and back re-downloaded
      // every thumbnail instead of hitting the cache.
      event.respondWith(cacheFirst(request, RUNTIME_CACHE))
      return
    }

    return
  }

  if (request.destination === 'image') {
    // Recipe photos (assets.tugy.dev, Unsplash, ...) - cache as viewed.
    event.respondWith(cacheFirst(request, RUNTIME_CACHE))
  }
})
