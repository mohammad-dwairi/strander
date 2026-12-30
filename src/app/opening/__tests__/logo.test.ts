// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('should have the logo that the app has as its icon', () => {
  expect(readFileSync('src/app/opening/logo.svg', 'utf8')).toBe(readFileSync('src-tauri/icons/icon.svg', 'utf8'))
})
