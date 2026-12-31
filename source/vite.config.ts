import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

/** The website. Its build goes to the root of the branch, which GitHub Pages serves. */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // GitHub Pages serves it below the name of the repository.
  base: './',
  build: { outDir: '..', emptyOutDir: false, assetsInlineLimit: 0 },
  server: { port: 1430, strictPort: true }
})
