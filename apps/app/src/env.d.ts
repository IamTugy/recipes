/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLERK_PUBLISHABLE_KEY: string
  // Set only in the Android app's build (`pnpm build:app`): the website the API lives on.
  readonly VITE_API_ORIGIN?: string
}
