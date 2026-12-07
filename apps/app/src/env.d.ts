/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLERK_PUBLISHABLE_KEY: string
  readonly VITE_NATIVE_VERSION: string
  readonly VITE_APP_RELEASE_FEED?: string
}
