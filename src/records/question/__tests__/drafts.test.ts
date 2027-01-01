import { expect, it } from 'vitest'

import { createQuestionDrafts } from '../drafts'

const answer = { question: 'How long?', isOther: false, own: '', why: '' }

it('should tell what would be lost, and nothing that was only opened or chosen', () => {
  const drafts = createQuestionDrafts()
  drafts.start('p1', { question: '', context: '', labels: [] })
  drafts.answer('p1', 'q1', { ...answer, chosen: 'A day' })
  expect(drafts.lost()).toEqual([])

  drafts.start('p1', { question: 'Who may?', context: '', labels: [] })
  drafts.answer('p1', 'q1', { ...answer, chosen: 'A day', why: 'It is enough.' })
  expect(drafts.lost()).toEqual([
    { id: 'p1', name: 'Who may?', isAsked: false },
    { id: 'q1', name: 'How long?', isAsked: true }
  ])
})

it('should drop what is typed in a project that is deleted, and in no other', () => {
  const drafts = createQuestionDrafts()
  drafts.answer('p1', 'q1', { ...answer, why: 'One' })
  drafts.answer('p2', 'q2', { ...answer, why: 'Two' })

  drafts.drop('p1')

  expect([...drafts.answers().keys()]).toEqual(['q2'])
})
