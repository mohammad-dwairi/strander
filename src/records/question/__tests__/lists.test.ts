import { describe, expect, it } from 'vitest'

import type { ProjectQuestion } from '@ipc/types/project-question'
import { fits, labelsToPress, openFirst, stillPressed } from '../lists'

const question = (
  id: string,
  { labels = [], waiting = [], ...rest }: Partial<ProjectQuestion> & { labels?: string[]; waiting?: string[] } = {}
): ProjectQuestion => ({
  id,
  revision: 1,
  details: { question: `What about ${id}?`, context: '', labels, answers: [], waiting },
  suggestion: null,
  decision: null,
  earlier: [],
  authorApp: null,
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z',
  ...rest
})

const says = (answer: string) => ({ answer, why: '' })

const ids = (questions: readonly ProjectQuestion[]) => questions.map(({ id }) => id)

describe('the order of questions', () => {
  it('should begin with a suggested answer, then with what holds a ticket up, then with the newest', () => {
    const { open } = openFirst([
      question('old'),
      question('new', { createdAt: '2026-12-09T08:00:00Z' }),
      question('waited', { waiting: ['t1'] }),
      question('suggested', { suggestion: { says: says('Yes'), app: 'Codex' } })
    ])

    expect(ids(open)).toEqual(['suggested', 'waited', 'new', 'old'])
  })

  it('should have the last decision first, apart from what is open', () => {
    const { open, decided } = openFirst([
      question('first', { decision: { says: says('Yes'), at: '2026-12-02T08:00:00Z' } }),
      question('open'),
      question('last', { decision: { says: says('No'), at: '2026-12-03T08:00:00Z' } })
    ])

    expect(ids(open)).toEqual(['open'])
    expect(ids(decided)).toEqual(['last', 'first'])
  })
})

describe('finding questions', () => {
  const all = [
    question('prices', { labels: ['prices', 'sale'] }),
    question('servers', { labels: ['sale'] }),
    question('cards', { labels: ['payments'] })
  ]

  it('should show what has every label that is pressed and every word that is typed', () => {
    const shown = (labels: string[], find = '') => ids(all.filter((one) => fits(one, { labels, find })))

    expect(shown(['sale'])).toEqual(['prices', 'servers'])
    expect(shown(['sale', 'prices'])).toEqual(['prices'])
    expect(shown([], 'ABOUT cards')).toEqual(['cards'])
    expect(shown(['sale'], 'cards')).toEqual([])
  })

  it('should find one by what was decided', () => {
    const decided = question('sale', { decision: { says: says('In January'), at: '2026-12-02T08:00:00Z' } })

    expect(fits(decided, { labels: [], find: 'january' })).toBe(true)
  })

  it('should offer only labels that leave something', () => {
    expect(labelsToPress(all, { labels: [], find: '' })).toEqual(['payments', 'prices', 'sale'])
    expect(labelsToPress(all, { labels: ['sale'], find: '' })).toEqual(['prices', 'sale'])
  })

  it('should let go of a label that no question has any more', () => {
    expect(stillPressed(all, ['sale', 'gone'])).toEqual(['sale'])
  })
})
