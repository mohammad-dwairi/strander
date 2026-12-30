import { expect, it } from 'vitest'

import type { CommitOfPullRequest } from '@ipc/types/commit-of-pull-request'
import type { Remark } from '@ipc/types/remark'
import { ownNameIn, talkOf } from '../talk'

const commit = (author: string, hour: number): CommitOfPullRequest => ({
  id: String(hour),
  subject: '',
  author,
  authoredAt: `2026-12-01T0${hour}:00:00Z`
})

it('should put the commits between what was said, and count those that one person added in a row', () => {
  const remark = { at: '2026-12-01T03:00:00.5Z' } as Remark

  const talk = talkOf({
    remarks: [remark],
    commits: [1, 2, 4].map((hour) => commit('lena', hour)).concat(commit('mo', 5))
  })

  expect(
    talk.map((one) => (one.is === 'commits' ? `${one.author} ${one.count} ${one.at.slice(11, 13)}` : 'said'))
  ).toEqual(['lena 2 02', 'said', 'lena 1 04', 'mo 1 05'])
})

it('should know the name of the person from what they wrote, also when that is only an answer', () => {
  const said = (author: string, isOwn: boolean, replies: Remark['replies'] = []) =>
    ({ author, isOwn, replies }) as Remark
  const answered = said('lena', false, [{ author: 'mo', isOwn: true, at: '', text: '' }])

  expect(ownNameIn({ isOwn: true, author: 'mo', remarks: [] })).toBe('mo')
  expect(ownNameIn({ isOwn: false, author: 'lena', remarks: [answered] })).toBe('mo')
  expect(ownNameIn({ isOwn: false, author: 'lena', remarks: [said('lena', false)] })).toBeUndefined()
})
