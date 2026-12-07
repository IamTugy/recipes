import { defineConfig } from 'tsup'

// ESM for the web app and the MCP server, CommonJS for the NestJS API, with types for both.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  target: 'node22',
})
