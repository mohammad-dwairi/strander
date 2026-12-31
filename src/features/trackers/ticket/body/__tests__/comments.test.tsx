import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import type { Comment } from '@ipc/types/comment'
import { createTicketWritings } from '@records/tracker/ticket-writings'
import { Comments } from '../comments'

const AT = '2026-12-01T08:00:00Z'

const said: Comment = {
  ...{ id: 'c', revision: 1, authorId: '', authorApp: null, text: 'It fails.' },
  ...{ createdAt: AT, updatedAt: AT }
}

/** Shows the comments of a ticket, whose next task is under way until it is let go. */
const show = () => {
  let answer: (isDone: boolean) => void = () => {}
  render(
    <Comments
      id="t"
      comments={[said]}
      writings={createTicketWritings({ read: vi.fn(), save: vi.fn() })}
      now={new Date(AT)}
      isSending={false}
      onTask={() => new Promise((resolve) => (answer = resolve))}
    />
  )
  return { finish: () => act(async () => answer(true)) }
}

const field = (name: string) => screen.getByRole<HTMLTextAreaElement>('textbox', { name })

const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } })

it('should clear the field once the comment is sent, and keep what was typed meanwhile', async () => {
  const { finish } = show()
  type('Write a comment', 'First')
  fireEvent.click(screen.getByRole('button', { name: 'Comment' }))
  type('Write a comment', 'Second')
  await finish()
  expect(field('Write a comment').value).toBe('Second')

  fireEvent.click(screen.getByRole('button', { name: 'Comment' }))
  await finish()
  expect(field('Write a comment').value).toBe('')
})

it('should go on with a comment that was edited further while it was saved', async () => {
  const { finish } = show()
  fireEvent.click(screen.getByRole('button', { name: /^More/ }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))

  type('Edit the comment', 'It fails at night.')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  type('Edit the comment', 'It fails at night, too.')
  await finish()
  expect(field('Edit the comment').value).toBe('It fails at night, too.')

  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await finish()
  expect(screen.queryByRole('textbox', { name: 'Edit the comment' })).toBeNull()
})
