// @ts-check
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import js from '@eslint/js'
import react from '@eslint-react/eslint-plugin'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier'
import checkFile from 'eslint-plugin-check-file'
import reactHooks from 'eslint-plugin-react-hooks'
import sortImports from 'eslint-plugin-simple-import-sort'
import tseslint from 'typescript-eslint'

const tests = ['**/__tests__/**', 'e2e/**', 'src/test-setup.ts']

/*
 * What a layer of the page may import, by the aliases of `tsconfig.json`. A block that sets `no-restricted-imports` takes
 * the place of the one before it, so each says all that holds for it. `__tests__/structure.test.ts` finds what a pattern
 * cannot: a relative way out of a module, and a circle of imports.
 */
const climbing = { group: ['../../../*'], message: 'Use an alias, such as @components/controls.' }
const inside = {
  regex: '^@(app|components|features|records)/[^/]+/',
  message: 'A folder is used through its front door, index.ts, and never by what is in it.'
}
const tauri = { regex: '^@tauri-apps/', message: 'Only src/ipc/commands.ts talks to the core.' }
const calls = { regex: '^@ipc/(?!types/)', message: 'Only the queries of src/records call the core.' }
const cache = { regex: '^@tanstack/', message: 'Only the queries of src/records read the cache.' }
/** The layers that stand above one, which it knows nothing of. */
const above = (/** @type {string} */ layers) => ({
  regex: `^@(${layers})/`,
  message: 'A layer imports only those below it: app, features, records, components, ipc, styles.'
})

const layer = (
  /** @type {string[]} */ files,
  /** @type {object[]} */ patterns,
  /** @type {string[]} */ ignores = []
) => ({
  files,
  ignores: [...tests, ...ignores],
  rules: { 'no-restricted-imports': ['error', { patterns: [climbing, inside, ...patterns] }] }
})

export default defineConfig(
  globalIgnores([
    'dist/',
    'site/dist/',
    'target/',
    'src-tauri/gen/',
    'src/ipc/types/',
    'crates/board/src/engine/board.js'
  ]),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.js', 'public/*.js', 'scripts/*.js'] },
        tsconfigRootDir: dirname(fileURLToPath(import.meta.url))
      }
    },
    plugins: { 'check-file': checkFile, 'simple-import-sort': sortImports },
    rules: {
      // names and shapes
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx,js,jsx}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true }
      ],
      'func-style': ['error', 'expression'],
      'prefer-arrow-callback': 'error',
      'arrow-body-style': 'error',
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      // The ways through one function. What has more of them does several things. A `switch` counts once, because one line
      // for each case is a list and no way through.
      complexity: ['error', { max: 15, variant: 'modified' }],
      'max-depth': ['error', 4],
      'max-params': ['error', 6],
      'simple-import-sort/imports': [
        'error',
        { groups: [['^\\u0000'], ['^node:', '^@?\\w'], ['^@(app|components|features|ipc|records|styles)/', '^\\.']] }
      ],
      'simple-import-sort/exports': 'error',

      // what is a mistake more often than not
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-duplicate-imports': ['error', { includeExports: true }],
      'no-self-compare': 'error',
      'no-template-curly-in-string': 'error',
      'no-unreachable-loop': 'error',
      'no-else-return': 'error',
      'no-useless-rename': 'error',
      'object-shorthand': 'error',
      'prefer-template': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-deprecated': [
        'error',
        {
          allow: [
            // The editors have no other way to put a text into the page as a step that can be undone.
            { from: 'lib', name: 'execCommand' },
            // What takes their place gives the page other elements.
            { from: 'package', package: 'react-aria-components', name: ['Checkbox', 'Radio', 'Switch'] }
          ]
        }
      ],
      // The core refuses with a plain object, because an error of JavaScript does not cross to the page.
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'file', name: 'CommandError' }], allowThrowingUnknown: true }
      ],
      '@typescript-eslint/no-unnecessary-boolean-literal-compare': 'error',
      '@typescript-eslint/return-await': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }]
    }
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, react.configs['recommended-typescript']],
    rules: {
      // These only say how a name has to end.
      '@eslint-react/naming-convention-ref-name': 'off',
      '@eslint-react/naming-convention-context-name': 'off',
      '@eslint-react/naming-convention-id-name': 'off',
      '@eslint-react/use-state': 'off',
      // What is drawn out of a text, such as the rows of a table, has nothing but its place to be known by.
      '@eslint-react/no-array-index-key': 'off',
      // The page goes on with the focus, or with the clipboard, right after it.
      '@eslint-react/dom-no-flush-sync': 'off'
    }
  },
  {
    files: ['src/**'],
    ignores: tests,
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'Import statically, where the import rules see it.' },
        {
          selector: "Identifier[name='__TAURI_INTERNALS__']",
          message: 'Only src/ipc/commands.ts talks to the core.'
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Text is drawn as text, never as HTML.'
        }
      ]
    }
  },
  layer(['src/components/**'], [above('app|features|records'), calls, cache, tauri]),
  layer(['src/records/**'], [above('app|features'), calls, cache, tauri], ['src/records/**/queries/**']),
  layer(['src/records/**/queries/**'], [above('app|features'), tauri]),
  layer(['src/features/**'], [above('app'), calls, cache, tauri]),
  layer(['src/app/**', 'src/main.tsx'], [calls, tauri]),
  layer(['src/ipc/**'], [above('app|features|records|components'), { ...tauri, regex: '^@tauri-apps/(?!api/core$)' }]),
  // Each is one table, with an entry for every command, reason or action.
  {
    files: ['src/ipc/commands.ts', 'src/records/words/error-words.ts', 'src/components/keymap/actions.ts'],
    rules: { 'max-lines': 'off' }
  },
  {
    // A test stands for the core and for the system, which answer with whatever it needs.
    files: tests,
    rules: {
      complexity: 'off',
      'max-lines': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/only-throw-error': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/unbound-method': 'off'
    }
  },
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  prettier,
  // After the settings of Prettier, which turn it off.
  { rules: { curly: 'error' } }
)
