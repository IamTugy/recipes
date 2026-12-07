import { Channel, invoke } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
import { z } from 'zod'

export const updateProgress = z.discriminatedUnion('phase', [
  z.object({ phase: z.literal('downloading'), received: z.number(), total: z.number() }),
  z.object({ phase: z.literal('installing') }),
])
export type UpdateProgress = z.infer<typeof updateProgress>

// Downloads the APK into Android's installer with progress (AppUpdatePlugin.kt); Android then replaces the app and
// reopens it. An app built before the updater existed has no such plugin: it hands the APK to the browser instead.
export async function installAppUpdate({ apkUrl, onProgress }: { apkUrl: string; onProgress: (progress: UpdateProgress) => void }) {
  const channel = new Channel<unknown>(message => onProgress(updateProgress.parse(message)))
  try {
    await invoke('plugin:app-update|install', { url: apkUrl, onProgress: channel })
  } catch (error) {
    if (!String(error).includes('app-update')) throw error
    await openUrl(apkUrl)
  }
}
