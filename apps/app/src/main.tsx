import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { LanguageProvider } from './context/LanguageContext'
import { ThemeProvider } from './context/ThemeContext'
import { LocalizedClerkProvider } from './context/LocalizedClerkProvider'
import { ToastProvider } from './context/ToastContext'
import JobsWatcher from './components/JobsWatcher'
import CookReminderBanner from './components/CookReminderBanner'
import AppUpdateBanner from './components/AppUpdateBanner'
import NativeLinks from './components/NativeLinks'
import './index.css'
import { watchDevice } from './lib/device'
import { liftLegacyHashRoute } from './lib/legacyHashRoute'
import { createQueryClient } from './lib/queryClient'
import { createAppRouter } from './router/routes'
import { AppCrashed } from './router/AppCrashed'
import { Toaster } from './components/ui/sonner'

if (!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY) {
  throw new Error('Add VITE_CLERK_PUBLISHABLE_KEY to the environment')
}

watchDevice({ win: window })

const lifted = liftLegacyHashRoute(window.location)
if (lifted) window.history.replaceState(null, '', lifted)

const queryClient = createQueryClient()
const router = createAppRouter()

// The router sits inside the providers so every screen reads language, theme and the signed-in user; the toast list
// sits inside the router because a toast can open a screen.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <ErrorBoundary FallbackComponent={AppCrashed}>
          <LocalizedClerkProvider>
            <QueryClientProvider client={queryClient}>
              <RouterProvider router={router} InnerWrap={AppChrome} />
            </QueryClientProvider>
          </LocalizedClerkProvider>
        </ErrorBoundary>
      </LanguageProvider>
    </ThemeProvider>
  </StrictMode>,
)

function AppChrome({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <JobsWatcher />
      <CookReminderBanner />
      <AppUpdateBanner />
      <NativeLinks />
      {children}
      <Toaster position="bottom-center" />
    </ToastProvider>
  )
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* PWA install support is best-effort */ })
  })
}
