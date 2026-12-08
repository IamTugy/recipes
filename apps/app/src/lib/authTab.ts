import { invoke } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
import { z } from 'zod'
import { parseAppId, type AppId } from './nativeApp'

const openResultSchema = z.discriminatedUnion('status', [
  // An Auth Tab closed itself on the app's link and handed it back.
  z.object({ status: z.literal('returned'), url: z.string() }),
  // The Auth Tab was closed before sign-in finished.
  z.object({ status: z.literal('cancelled') }),
  // A Custom Tab or the browser is open; the app's link comes back through the deep-link plugin.
  z.object({ status: z.literal('opened') }),
])
export type AuthTabResult = z.infer<typeof openResultSchema>

const isMissingPlugin = (error: unknown) => String(error).includes('auth-tab')

// The browser fallback for sign-in (AuthTabPlugin.kt): an Auth Tab that closes itself and resolves with the app's
// link, else a Custom Tab. An app built before the plugin existed opens the system browser instead.
export async function openAuthTab({ url }: { url: string }): Promise<AuthTabResult> {
  try {
    // Apps before the Auth Tab resolve with nothing: they opened a Custom Tab.
    return openResultSchema.catch({ status: 'opened' }).parse(await invoke('plugin:auth-tab|open', { url }))
  } catch (error) {
    if (!isMissingPlugin(error)) throw error
    await openUrl(url)
    return { status: 'opened' }
  }
}

// Whether sign-in opens in an Auth Tab, so the website ends on the plain app link the tab waits for.
export async function authTabSupported(): Promise<boolean> {
  try {
    return z.object({ authTab: z.boolean() }).parse(await invoke('plugin:auth-tab|support')).authTab
  } catch (error) {
    // Apps before the Auth Tab have no `support` command.
    if (isMissingPlugin(error) || String(error).includes('support')) return false
    throw error
  }
}

// The app's package, for the website to send the ticket back to this app only.
export async function installedAppId(): Promise<AppId> {
  try {
    return parseAppId(z.object({ appId: z.string() }).parse(await invoke('plugin:auth-tab|app_id')).appId) ?? 'dev.tugy.recipes'
  } catch (error) {
    if (!isMissingPlugin(error)) throw error
    return 'dev.tugy.recipes'
  }
}
