import { invoke } from '@tauri-apps/api/core'
import { match, P } from 'ts-pattern'
import { z } from 'zod'

// How an installed Android app gets updates (docs/DESIGN.md, "Android updates and signing"). Android only updates an
// app with an APK signed by the same key. Google Play re-signs what it ships with its own key, while the GitHub
// release APK is signed with the upload key, so each install updates only through the channel it came from:
// - 'play': installed by Google Play, updated through Play's in-app updates;
// - 'release-apk': signed with the upload key (the GitHub release APK), updated in place from the next one;
// - 'none': anything else (a debug build, a copy from elsewhere): no update is offered, as none would install.
export type UpdateChannel = 'play' | 'release-apk' | 'none'

// SHA-256 of the upload key's certificate, which signs every GitHub release APK (android-release.yml). The same value
// is in public/.well-known/assetlinks.json.
export const RELEASE_APK_SIGNER = '8F:FD:AB:5C:61:8C:CF:E0:17:1C:5B:BE:4B:79:94:18:B0:00:B3:C4:A8:08:EF:01:1F:99:71:75:C9:92:7C:DB'
export const PLAY_STORE_INSTALLER = 'com.android.vending'

// null (or absent) when Android doesn't say: installed over adb, or no signer it can read.
export const appSource = z.object({ installer: z.string().nullish(), signer: z.string().nullish() })
export type AppSource = z.infer<typeof appSource>

// `source` null: an app from before AppUpdatePlugin reported it (1.2.0 and older). Those were only ever published as
// the release APK, so they keep updating from it.
export function updateChannel({ source }: { source: AppSource | null }): UpdateChannel {
  return match(source)
    .with(null, () => 'release-apk' as const)
    .with({ installer: PLAY_STORE_INSTALLER }, () => 'play' as const)
    .with({ signer: P.when(signer => signer?.toUpperCase() === RELEASE_APK_SIGNER) }, () => 'release-apk' as const)
    .otherwise(() => 'none' as const) // no-smell: installers and signers are open-ended strings
}

// Who installed this app and its signer, from AppUpdatePlugin.kt; null in an app built before it could tell.
export async function fetchAppSource(): Promise<AppSource | null> {
  try {
    return appSource.parse(await invoke('plugin:app-update|source'))
  } catch (error) {
    // The page is new, the app may be old: Tauri refuses a command the installed app doesn't have.
    if (!String(error).includes('not allowed by ACL')) throw error
    return null
  }
}

// Android's version code for a Tauri version: major * 1_000_000 + minor * 1_000 + patch.
export function versionFromCode({ versionCode }: { versionCode: number }): string {
  return `${Math.floor(versionCode / 1_000_000)}.${Math.floor(versionCode / 1_000) % 1_000}.${versionCode % 1_000}`
}

const playUpdateInfo = z.object({ available: z.boolean(), versionCode: z.number().int().nonnegative() })

// The version Google Play has ready for this install, or null when it has none.
export async function fetchPlayUpdate(): Promise<{ version: string } | null> {
  const info = playUpdateInfo.parse(await invoke('plugin:app-update|play_update_info'))
  return info.available ? { version: versionFromCode({ versionCode: info.versionCode }) } : null
}

// Google Play's update screen over the app; Play restarts the app on the new version.
export async function startPlayUpdate(): Promise<void> {
  await invoke('plugin:app-update|play_update')
}
