import { isTauri } from '@tauri-apps/api/core'
import { z } from 'zod'

// True inside the Android app (Tauri), false on the website.
export const isNativeApp: boolean = isTauri()

// Sign-in for the app happens in the system browser (Google refuses OAuth inside an app's webview): the app opens this
// page on the website, which signs the user in with Clerk and sends a one-time ticket back on APP_AUTH_URL.
export const APP_SIGN_IN_PATH = '/app-sign-in'
export const APP_AUTH_URL = 'dev.tugy.recipes://auth'

const authLinkSearch = z.object({ ticket: z.string().min(1) })

// The ticket in a link the app was opened with, or null for any other link.
export function ticketFromLink({ link }: { link: string }): string | null {
  if (!link.startsWith(`${APP_AUTH_URL}?`)) return null
  const parsed = authLinkSearch.safeParse(Object.fromEntries(new URL(link).searchParams))
  return parsed.success ? parsed.data.ticket : null
}

// Shared recipe links (https://recipes.tugy.dev/recipes/...) open the app through Android App Links; this is the
// in-app path to show for one, or null for any other link.
const APP_LINK_ORIGIN = 'https://recipes.tugy.dev'

export function appPathFromLink({ link }: { link: string }): string | null {
  if (!URL.canParse(link)) return null
  const url = new URL(link)
  if (url.origin !== APP_LINK_ORIGIN || !url.pathname.startsWith('/recipes/')) return null
  return `${url.pathname}${url.search}${url.hash}`
}

export function appAuthLink({ ticket }: { ticket: string }): string {
  return `${APP_AUTH_URL}?${new URLSearchParams({ ticket })}`
}
