import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

interface Change {
  /** The modules that it is made in, or every one of the package. */
  readonly within?: RegExp
  readonly what: string
  readonly from: RegExp
  readonly to: string
  /** How many places there are for it. */
  readonly times: number
}

/**
 * What xterm.js does that a locked page refuses, and the same done in a way that it allows, so that neither
 * `freezePrototype` nor the content policy is loosened for it.
 */
const xtermChanges: readonly Change[] = [
  {
    // An assignment fails on an object whose prototype has a frozen `toString`. To define one does not.
    what: 'a toString of its own',
    from: /\b(\w+)\.toString=(\w+);/g,
    to: 'Object.defineProperty($1,"toString",{value:$2});',
    times: 1
  },
  {
    // The policy refuses a style as an attribute, and leaves `element.style` to the page's own code.
    what: 'the colours of a letter',
    from: /\b(\w+)\.setAttribute\("style",`\$\{\1\.getAttribute\("style"\)\|\|""\}\$\{(\w+)\};`\)/g,
    to: '$1.style.cssText+=$2',
    times: 1
  },
  {
    // The policy takes a style element with the page's nonce alone.
    what: 'a style element',
    from: /=([\w.]+\.createElement\("style"\))/g,
    to: '=Object.assign($1,{nonce:document.querySelector(\'meta[property="csp-nonce"]\')?.nonce??""})',
    times: 3
  }
]

/**
 * The same for the languages of CodeMirror that keep their words in an object: `constructor` is a word of these, and
 * nothing can be assigned under that name while the prototype is frozen. Kotlin, Scala and C# would have no colours.
 */
const languageChanges: readonly Change[] = [
  {
    within: /mode\/(clike|pascal|sql)\.js/,
    what: 'a list of words',
    from: /obj\[words\[i\]\] = true;/g,
    to: 'Object.defineProperty(obj, words[i], { value: true, enumerable: true });',
    times: 1
  },
  {
    within: /mode\/mllike\.js/,
    what: 'a list of words',
    from: /words\[prop\] = parserConfig\.extraWords\[prop\];/g,
    to: 'Object.defineProperty(words, prop, { value: parserConfig.extraWords[prop], enumerable: true });',
    times: 1
  }
]

/** Makes the changes, or fails the build when a new version of the package has another number of places for one. */
const inLockedPage = (name: string, id: RegExp, changes: readonly Change[]): Plugin => ({
  name: `${name}-in-locked-page`,
  transform: {
    filter: { id },
    handler(code, id) {
      let changed = code
      for (const { within, what, from, to, times } of changes) {
        if (within && !within.test(id)) {
          continue
        }
        const found = code.match(from)?.length ?? 0
        if (found !== times) {
          this.error(`${name} has ${what} in ${found} places, not ${times}`)
        }
        changed = changed.replace(from, to)
      }
      return { code: changed, map: null }
    }
  }
})

export default defineConfig({
  plugins: [
    react(),
    inLockedPage('xterm.js', /@xterm\/xterm\/lib\/xterm\.mjs/, xtermChanges),
    inLockedPage('CodeMirror', /@codemirror\/legacy-modes\/mode\/(clike|pascal|sql|mllike)\.js/, languageChanges)
  ],
  // The development server would bundle them before the plugins see them.
  optimizeDeps: {
    exclude: ['@xterm/xterm', '@codemirror/legacy-modes']
  },

  // For a browser this package gives a build that needs a document, which the worker that reads long texts has not: the
  // one for Node is plain.
  resolve: {
    tsconfigPaths: true,
    alias: {
      'decode-named-character-reference': fileURLToPath(import.meta.resolve('decode-named-character-reference'))
    }
  },
  // Tauri replaces this placeholder in the served page with the nonce its content policy gives to styles, so styles
  // added while the app runs can carry it. Vite writes it into a `<meta property="csp-nonce">` tag.
  html: { cspNonce: '__TAURI_STYLE_NONCE__' },
  // The content policy allows no `data:` addresses, so no asset is inlined as one.
  build: { assetsInlineLimit: 0 },

  // Vite would clear the errors of the Rust build.
  clearScreen: false,
  // Tauri expects this port.
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/crates/**', '**/target/**'] }
  },
  test: {
    environment: 'jsdom',
    // Without it a test would read every CSS file as empty.
    css: true,
    setupFiles: ['src/test-setup.ts'],
    // Tests that open the whole app and many pages take 4 seconds on GitHub's machines, too near to the usual limit of 5.
    testTimeout: 15_000,
    // The tests of the languages need them as the plugin changes them.
    server: {
      deps: { inline: [/@codemirror\/(language-data|legacy-modes)/] }
    },
    include: ['src/**/*.test.{ts,tsx}', '__tests__/*.test.ts']
  }
})
