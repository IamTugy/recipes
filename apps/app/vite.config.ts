import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import yaml from '@modyfi/vite-plugin-yaml'
import { previewApi } from './preview/api'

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
    define: preview ? { 'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify('preview') } : {},
  }
})
