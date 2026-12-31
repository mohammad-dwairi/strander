import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

/** The website. It has a build of its own, and nothing of it goes into the app. */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // GitHub Pages serves it below the name of the repository.
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 1430, strictPort: true }
})
