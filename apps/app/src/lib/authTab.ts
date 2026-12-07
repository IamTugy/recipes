import { invoke } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
import { z } from 'zod'
import { parseAppId, type AppId } from './nativeApp'

// Opens sign-in in a Custom Tab over the app (AuthTabPlugin.kt), which closes when the website opens the app again.
// An app built before the plugin existed opens the system browser instead.
export async function openAuthTab({ url }: { url: string }): Promise<void> {
  try {
    await invoke('plugin:auth-tab|open', { url })
  } catch (error) {
    if (!String(error).includes('auth-tab')) throw error
    await openUrl(url)
  }
}

// The app's package, for the website to send the ticket back to this app only.
export async function installedAppId(): Promise<AppId> {
  try {
    return parseAppId(z.object({ appId: z.string() }).parse(await invoke('plugin:auth-tab|app_id')).appId) ?? 'dev.tugy.recipes'
  } catch (error) {
    if (!String(error).includes('auth-tab')) throw error
    return 'dev.tugy.recipes'
  }
}
