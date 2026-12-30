import { expect, it } from 'vitest'

import { hasColours, readLanguage, wordsOf } from '../words'

it('should tell the words of a code once its language is read', async () => {
  const code = 'const total = 5'
  await readLanguage('ts')

  const words = wordsOf('ts', code)!.map(({ from, to, className }) => [code.slice(from, to), className])
  expect(words).toContainEqual(['const', expect.stringContaining('keyword')])
  expect(words).toContainEqual(['5', expect.stringContaining('number')])
})

it('should have no colours for a language that nobody knows, and none for a code that is too long', async () => {
  await readLanguage('nobody-knows')
  expect(hasColours('nobody-knows')).toBe(false)
  expect(wordsOf('nobody-knows', 'x')).toBeUndefined()

  await readLanguage('ts')
  expect(wordsOf('ts', 'const a = 1\n'.repeat(2_000))).toEqual([])
})
