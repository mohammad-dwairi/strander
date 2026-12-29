import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

/** Builds the part of the page that the core runs, into the one file that `crates/board` has built in. */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: false,
  resolve: { tsconfigPaths: true },
  logLevel: 'warn',
  plugins: [
    {
      name: 'ids-from-the-core',
      enforce: 'pre',
      resolveId: (id) => (id === 'uuid' ? '\0uuid' : undefined),
      load: (id) => (id === '\0uuid' ? 'export const v7 = () => globalThis.newId();' : undefined)
    }
  ],
  build: {
    outDir: 'crates/board/src/engine',
    emptyOutDir: false,
    target: 'es2023',
    minify: false,
    lib: {
      entry: 'src/records/canvas/for-core.ts',
      formats: ['iife'],
      name: 'board',
      fileName: () => 'board.js'
    }
  }
})
