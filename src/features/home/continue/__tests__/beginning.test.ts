import { expect, it } from 'vitest'

import type { Content } from '@ipc/types/content'
import { beginningOf } from '../beginning'

const textIn = (text: string): Content => ({ kind: 'document', text, screens: 'headings' })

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

  expect(beginningOf(textIn(text))).toBe('A leader is chosen for a term. Ask Wait Rarely both.')
})

it('should be what a plan is for before how it is done, and nothing of what has no words', () => {
  const plan = { kind: 'plan', goal: '', approach: 'Slowly.', decisions: [], steps: ['One', 'Two'] } as const
  expect(beginningOf({ ...plan, decisions: [], steps: ['One', 'Two'], openQuestions: '' })).toBe('Slowly. One Two')
  expect(beginningOf({ kind: 'page', html: '<b>Hello</b>' })).toBe('')
  expect(beginningOf(textIn('> '.repeat(700)))).toBe('')
})

it('should be short, whatever the text is', () => {
  expect(beginningOf(textIn('word '.repeat(9000))).length).toBeLessThanOrEqual(320)
})
