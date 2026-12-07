import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import yaml from '@modyfi/vite-plugin-yaml'
import { previewApi } from './preview/api'

// The Android shell version this web build needs (src/lib/nativeVersion.ts): a newer web build can call native parts an
// older installed app lacks, so it asks for an update instead.
const nativeVersion: unknown = JSON.parse(readFileSync(new URL('./src-tauri/native-version.json', import.meta.url), 'utf8')).version

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url))

// https://vite.dev/config/
// `--mode preview` (pnpm dev:preview) swaps Clerk for an always-signed-in fake and serves sample data, so every screen
// opens locally without the API. See preview/api.ts.
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview'
  return {
    plugins: [react(), tailwindcss(), yaml(), ...(preview ? [previewApi()] : [])],
    resolve: {
      alias: {
        ...(preview ? { '@clerk/react': src('dev/fakeClerk.tsx') } : {}),
        '@': src(''),
      },
    },
    define: {
      'import.meta.env.VITE_NATIVE_VERSION': JSON.stringify(nativeVersion),
      ...(preview ? { 'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify('preview') } : {}),
    },
  }
})
