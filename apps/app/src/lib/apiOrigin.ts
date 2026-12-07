// Where the API lives. The website calls it on its own origin (`/api/...`); the Android app's page is served from the
// app itself, so its build sets VITE_API_ORIGIN to the website and every `/api/` request goes there.
export const API_ORIGIN: string = import.meta.env.VITE_API_ORIGIN ?? ''

// Sends the app's relative `/api/` requests to the website. Installed once at start-up, only when API_ORIGIN is set,
// so the many `fetch('/api/...')` calls work unchanged in both places.
export function routeApiRequests({ win, origin }: { win: Pick<Window, 'fetch'>; origin: string }) {
  if (!origin) return
  const send = win.fetch.bind(win)
  win.fetch = (input, init) =>
    typeof input === 'string' && input.startsWith('/api/') ? send(`${origin}${input}`, init) : send(input, init)
}

// For URLs the browser loads itself (an <img src>), which never pass through fetch.
export function apiUrl(path: `/api/${string}`): string {
  return `${API_ORIGIN}${path}`
}
