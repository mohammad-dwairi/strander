import { expect, it } from 'vitest'

import { beginningOf } from '../beginning-of'

it('should be the first words without the signs of Markdown, its headings and what is no words', () => {
  const text = [
    '# Raft',
    '<!-- not for others -->',
    'A **leader** is [chosen](https://example.com) for a `term`.',
    '| a | b |\n| - | - |\n| 1 | 2 |',
    '- Ask\n- Wait',
    '> [!NOTE]\n> Rarely both.',
    '```js\ncode()\n```'
  ].join('\n\n')

  expect(beginningOf(text)).toBe('A leader is chosen for a term. Ask Wait Rarely both.')
})

it('should be nothing of what has no words', () => {
  expect(beginningOf('# Raft')).toBe('')
  expect(beginningOf('> '.repeat(700))).toBe('')
})

it('should be short, whatever the text is', () => {
  expect(beginningOf('word '.repeat(9000)).length).toBeLessThanOrEqual(320)
})
