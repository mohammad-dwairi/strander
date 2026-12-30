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

/** What begins a part of a text that is no text itself. */
const START = '$' + '{'

it('should know a function by its name wherever it stands, and what is put into a text', async () => {
  const code = [
    "import { get, Kept } from './net'",
    '@kept(size.of(5), { of: [Some] })',
    'const price = async () => ({ total, late: 1 })',
    `const id = get(\`/${START}total}\`)`
  ].join('\n')
  await readLanguage('ts')

  const words = wordsOf('ts', code)!.map(({ from, to, className }) => [code.slice(from, to), className])
  const of = (word: string) => words.filter(([one]) => one === word).map(([, className]) => className)
  expect(of('get')).toEqual([expect.stringContaining('function'), expect.stringContaining('function')])
  expect(of('price')).toEqual([expect.stringContaining('function')])
  expect(of('kept')).toEqual([expect.stringContaining('annotation')])
  expect(of(START)).toEqual([expect.stringContaining('escape')])
  expect(of('total')).toEqual([expect.stringContaining('plain')])
  expect([...of('id'), ...of('Kept'), ...of('size'), ...of('Some')]).toEqual([])
})
