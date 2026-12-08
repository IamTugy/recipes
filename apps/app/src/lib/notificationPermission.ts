import { invoke } from '@tauri-apps/api/core'
import { z } from 'zod'

// The notification plugin's own isPermissionGranted/requestPermission read `window.Notification`, which in the
// Android app is the WebView's (always "denied": the plugin's replacement isn't injected into the remote page). Ask
// the plugin's native side instead: granted is true, denied false, not asked yet null.
const granted = z.boolean().nullable()
const requested = z.enum(['granted', 'denied', 'prompt', 'prompt-with-rationale'])

export async function ensureNotificationPermission(): Promise<boolean> {
  const state = granted.parse(await invoke('plugin:notification|is_permission_granted'))
  if (state !== null) return state
  return requested.parse(await invoke('plugin:notification|request_permission')) === 'granted'
}
