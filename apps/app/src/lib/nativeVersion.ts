import semver from 'semver'
import { z } from 'zod'

// Every merge updates the website, and the Android app loads the website, so new web code reaches installed apps at
// once. Native parts (plugins, permissions) only change with a new APK, when src-tauri/native-version.json goes up.
// The web build knows that version, so an app older than it asks for an update instead of calling what it lacks.
export const REQUIRED_NATIVE_VERSION = z
  .string()
  .refine(version => semver.valid(version) !== null, 'native-version.json must hold a semver version')
  .parse(import.meta.env.VITE_NATIVE_VERSION)

// Signed APKs, published by .github/workflows/android-release.yml.
export const APP_DOWNLOAD_URL = 'https://github.com/IamTugy/recipes/releases/latest'

export function isNativeAppOutdated({ installed, required = REQUIRED_NATIVE_VERSION }: { installed: string; required?: string }): boolean {
  return semver.lt(installed, required)
}
