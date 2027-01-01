import { describe, expect, it } from 'vitest'

import type { DocumentComment } from '@ipc/types/document-comment'
import { changesOfVersion } from '../for-comments'
import { undoHunk } from '../undo-hunk'

const was = 'Four seconds.\n\nThe bank stays. It is fast.\n\n1. Ask\n2. Test'

const is = 'Two seconds.\n\nThe bank stays.\n\n1. Ask\n2. Mail\n3. Test'

const commented = (id: string, was: string, is: string, version = 2) =>
  ({ id, answers: [{ change: { version, was, is } }] }) as unknown as DocumentComment

const changes = (comments: DocumentComment[] = []) => changesOfVersion({ number: 2, was, is }, comments)

/** Undoes the change of that number in what the text says now. */
const undo = (number: number, now = is) => undoHunk(was, is, changes()[number].hunk, now)

describe('changesOfVersion', () => {
  it('should tell each place that changed, and the comment that it was for', () => {
    const comments = [
      commented('a', 'Four', 'Two'),
      commented('b', ' It is fast.', ''),
      commented('c', 'Ask', 'Ask', 3)
    ]

    expect(changes(comments).map(({ was, is, commentId }) => [was, is, commentId])).toEqual([
      ['Four seconds.', 'Two seconds.', 'a'],
      ['The bank stays. It is fast.', 'The bank stays.', 'b'],
      ['2. Test', '2. Mail\n3. Test', undefined]
    ])
  })
})

describe('undoHunk', () => {
  it('should undo one change and leave the others', () => {
    expect(undo(1)).toEqual({ is: 'done', text: is.replace('The bank stays.', 'The bank stays. It is fast.') })
  })

  it('should leave what was written since in other places', () => {
    const now = `New.\n\n${is.replace('1. Ask', '1. Ask once')}\n\nMore.`

    expect(undo(1, now)).toEqual({ is: 'done', text: now.replace('The bank stays.', 'The bank stays. It is fast.') })
  })

  it('should leave the choice to the person when they wrote in the same lines', () => {
    const now = is.replace('Two seconds.', 'Two seconds, I hope.')

    expect(undo(0, now)).toEqual({
      is: 'edited',
      now: 'Two seconds, I hope.',
      before: 'Four seconds.',
      text: now.replace('Two seconds, I hope.', 'Four seconds.')
    })
  })

  it('should not undo twice', () => {
    for (const number of [0, 1, 2]) {
      const once = undo(number)
      expect(once.is === 'done' && undo(number, once.text)).toEqual({ is: 'undone' })
    }
  })

  it('should put back lines that are gone, and only once', () => {
    const before = 'One\n\nTwo\n\nThree'
    const after = 'One\n\nThree'
    const [{ hunk }] = changesOfVersion({ number: 2, was: before, is: after }, [])

    expect(undoHunk(before, after, hunk, `${after}\n\nFour`)).toEqual({ is: 'done', text: `${before}\n\nFour` })
    expect(undoHunk(before, after, hunk, before)).toEqual({ is: 'undone' })
  })
})
