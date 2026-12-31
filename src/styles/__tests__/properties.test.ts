import { expect, it } from 'vitest'

const sheets = import.meta.glob<string>('/src/**/*.css', { query: '?raw', import: 'default', eager: true })

const components = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/__tests__/**'], {
  query: '?raw',
  import: 'default',
  eager: true
})

it('should use no custom property that nothing gives a value', () => {
  const inSheets = Object.values(sheets).flatMap((css) => [...css.matchAll(/(--[\w-]+)\s*:/g)])
  const inComponents = Object.values(components).flatMap((code) => [...code.matchAll(/['"`](--[\w-]+)/g)])
  const given = new Set([...inSheets, ...inComponents].map(([, name]) => name))
  // One with a value beside it, for where it has none, is meant to be missing.
  const missing = Object.entries(sheets).flatMap(([path, css]) =>
    [...css.matchAll(/var\((--[\w-]+)\)/g)].filter(([, name]) => !given.has(name)).map(([, name]) => `${path}: ${name}`)
  )

  expect(given.size).toBeGreaterThan(100)
  expect(missing).toEqual([])
})
