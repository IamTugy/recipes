import { isTauri } from '@tauri-apps/api/core'
import { appSignInChallengeSchema } from '@recipes/contract'
import { isDefined, pickBy } from 'remeda'
import { z } from 'zod'
import type { Lang } from '@/types'

// True inside the Android app (Tauri), false on the website.
export const isNativeApp: boolean = isTauri()

// Sign-in for the app happens in a Custom Tab (Google refuses OAuth inside an app's webview): the app opens this page
// on the website, which signs the user in with Clerk and sends a one-time ticket back on APP_AUTH_URL.
export const APP_SIGN_IN_PATH = '/app-sign-in'
const APP_AUTH_SCHEME = 'dev.tugy.recipes'
export const APP_AUTH_URL = `${APP_AUTH_SCHEME}://auth`

// The apps that may ask the website to sign them in: the Play and release build, and the debug build beside it.
const appIdSchema = z.enum(['dev.tugy.recipes', 'dev.tugy.recipes.beta'])
export type AppId = z.infer<typeof appIdSchema>

// The search of /app-sign-in: the app's PKCE challenge (the API parks the ticket under it for the app to claim), the
// app's package, so the ticket goes back to that app, and the app's language. A malformed value is dropped, not an error: the page still
// signs in and hands back through the plain link.
export const appSignInSearch = z.object({
  challenge: appSignInChallengeSchema.optional().catch(undefined),
  app: appIdSchema.optional().catch(undefined),
  // The app's language: the tab has its own storage, so it would otherwise follow the browser's.
  lang: z.enum(['he', 'en']).optional().catch(undefined),
  // 'auth': an Auth Tab, which waits for the plain app link and closes itself on it (AuthTabPlugin.kt).
  tab: z.enum(['auth']).optional().catch(undefined),
})
export type AppSignInSearch = z.infer<typeof appSignInSearch>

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

// The link that hands the ticket back to the app. An Auth Tab waits for the plain link. Otherwise naming the package
// (an Android intent link) opens that app straight away, with no "open with" chooser when the debug build shares the
// scheme; the result is the same link.
export function appReturnLink({ ticket, app, tab }: { ticket: string; app?: AppId; tab?: 'auth' }): string {
  if (!app || tab === 'auth') return appAuthLink({ ticket })
  return `intent://auth?${new URLSearchParams({ ticket })}#Intent;scheme=${APP_AUTH_SCHEME};package=${app};end`
}

// /app-sign-in with the app's challenge and package, as a path (Clerk's return after Google) or a full URL.
export function appSignInPath({ challenge, app, lang, tab }: AppSignInSearch): string {
  const search = new URLSearchParams(pickBy({ challenge, app, lang, tab }, isDefined)).toString()
  return search ? `${APP_SIGN_IN_PATH}?${search}` : APP_SIGN_IN_PATH
}

export function appSignInUrl({ origin, challenge, app, lang, tab }: {
  origin: string
  challenge: string
  app: AppId
  lang: Lang
  tab?: 'auth'
}): string {
  return `${origin}${appSignInPath({ challenge, app, lang, tab })}`
}

export const parseAppId = (value: unknown): AppId | undefined => appIdSchema.safeParse(value).data
