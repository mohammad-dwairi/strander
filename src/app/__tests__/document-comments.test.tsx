import { mockIPC } from '@tauri-apps/api/mocks'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Commands } from '@ipc/commands'
import type { DocumentComment } from '@ipc/types/document-comment'
import type { Item } from '@ipc/types/item'

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const at = new Date(2026, 11, 10, 8, 30).toISOString()

const dates = { createdAt: at, updatedAt: at }

const workspace = { id: 'w1', name: 'Acme', revision: 1, isPersonal: true, ...dates }

const project = {
  ...{ id: 'p1', workspaceId: workspace.id, revision: 1, colour: 'teal', ...dates },
  details: { name: 'Checkout', description: '' }
}

const first = 'The price takes four seconds.\n\nThe bank stays as it is.'

const second = 'The price takes two seconds.\n\nThe bank stays as it is.\n\nThe receipt goes into a queue.'

const comment = (id: string, more: Partial<DocumentComment> = {}): DocumentComment => ({
  ...{ id, words: null, text: 'Say it shorter', version: 1, isClosed: false, readBy: null, readAt: null },
  ...{ isNew: false, at, answers: [] },
  ...more
})

/** One that an app changed the document for in version 2. */
const answered = comment('c1', {
  words: { said: 'seconds', before: 'The price takes four', after: '. The bank' },
  text: 'Too slow',
  readBy: 'Claude Code',
  readAt: at,
  isNew: true,
  answers: [
    { app: 'Claude Code', text: 'Two is what we measured.', change: { version: 2, was: 'four', is: 'two' }, at }
  ]
})

/** What the core holds. */
let item: Item

let isVersionNew: boolean

let comments: DocumentComment[]

const textOf = ({ details }: Item) => (details.content.kind === 'document' ? details.content.text : '')

const change = (id: string, more: Partial<DocumentComment>) => {
  comments = comments.map((one) => (one.id === id ? { ...one, ...more } : one))
  return null
}

const answer = (command: string, args: never): unknown => {
  const of = <Name extends keyof Commands>() => args as unknown as Commands[Name]['args']
  switch (command) {
    case 'list_items': {
      const { id, folderId, place, revision, updatedAt, details } = item
      const summary = { id, folderId, place, revision, updatedAt, title: details.title, kind: 'document', linked: [] }
      const hasNewAnswer = comments.some(({ isNew }) => isNew)
      return of<'list_items'>().projectId ? [{ ...summary, hasNewVersion: isVersionNew, hasNewAnswer }] : []
    }
    case 'read_item':
      return item
    case 'change_item':
      item = { ...item, revision: item.revision + 1, details: of<'change_item'>().details }
      return item
    case 'list_versions': {
      const version = { name: null, at }
      return {
        versions: [
          { ...version, number: 2, app: 'Claude Code', origin: { how: 'written' }, isNew: isVersionNew },
          { ...version, number: 1, app: null, origin: { how: 'saved' }, isNew: false }
        ],
        isTypedSince: false
      }
    }
    case 'read_version': {
      const { number } = of<'read_version'>()
      return { number, text: number === 1 ? first : second }
    }
    case 'note_versions_seen':
      isVersionNew = false
      return null
    case 'list_document_comments':
      return comments
    case 'comment_on_document': {
      const { id, words, text } = of<'comment_on_document'>()
      comments = [...comments, comment(id, { words, text, version: 2 })]
      return null
    }
    case 'answer_document_comment': {
      const { comment, text } = of<'answer_document_comment'>()
      const { answers } = comments.find(({ id }) => id === comment.id)!
      return change(comment.id, { answers: [...answers, { app: null, text, change: null, at }] })
    }
    case 'close_document_comment': {
      const { comment, isClosed } = of<'close_document_comment'>()
      return change(comment.id, { isClosed })
    }
    case 'delete_document_comment': {
      const { id } = of<'delete_document_comment'>()
      comments = comments.filter((one) => one.id !== id)
      return null
    }
    case 'note_answers_seen':
      comments = comments.map((one) => ({ ...one, isNew: false }))
      return null
    case 'list_workspaces':
      return [workspace]
    case 'list_projects':
      return [project]
    case 'read_last_saved':
      return { at: null }
    default:
      return command.startsWith('list_') ? [] : undefined
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9), toFake: ['Date'] })
  localStorage.clear()
  isVersionNew = true
  comments = [answered]
  item = {
    ...{ id: 'd1', workspaceId: workspace.id, projectId: project.id, folderId: null, place: 0, revision: 4, ...dates },
    details: { title: 'Checkout speed', content: { kind: 'document', text: second, screens: 'headings' } }
  } as unknown as Item
  mockIPC((command, args) => answer(command, (args as { readonly args: unknown }).args as never), {
    shouldMockEvents: true
  })
})

afterEach(() => {
  vi.useRealTimers()
})

const openDocument = async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click((await screen.findAllByText('Checkout speed')).find((one) => one.closest('[role=row]'))!)
  await screen.findByRole('textbox', { name: 'Text' })
  return user
}

const findPanel = async () => within(await screen.findByRole('region', { name: 'Comments and versions' }))

const showComments = async () => {
  const user = await openDocument()
  await user.click(screen.getByRole('button', { name: /^Comments and versions/ }))
  return { user, panel: await findPanel() }
}

const marked = () => [...document.querySelectorAll('[data-comment]')].map(({ textContent }) => textContent)

describe('Comments on a document', () => {
  it('should comment on the words that are selected', async () => {
    comments = []
    const user = await openDocument()
    act(() => screen.getByRole('textbox', { name: 'Text' }).focus())
    document.getSelection()!.selectAllChildren(screen.getByText('The bank stays as it is.'))
    act(() => void document.dispatchEvent(new Event('selectionchange')))

    await user.click(await screen.findByRole('button', { name: 'Comment' }))
    const panel = await findPanel()
    await user.type(panel.getByRole('textbox', { name: 'What do you want to say?' }), 'Why?')
    await user.click(panel.getByRole('button', { name: 'Comment' }))

    await waitFor(() => expect(comments).toHaveLength(1))
    expect(comments[0]).toMatchObject({ text: 'Why?', words: { said: 'The bank stays as it is.' } })
    await waitFor(() => expect(marked()).toEqual(['The bank stays as it is.']))
    expect(panel.getByText('Look at my comments on “Checkout speed” in Strander.')).toBeTruthy()
  })

  it('should show what an app answered and changed for a comment, and that it is new', async () => {
    const { panel } = await showComments()

    expect(await panel.findByText('Two is what we measured.')).toBeTruthy()
    expect(panel.getByRole('img', { name: 'New answer' })).toBeTruthy()
    const open = within(panel.getByRole('list', { name: 'Open comments' }))
    await waitFor(() => expect(open.getByText('four').tagName).toBe('DEL'))
    expect(open.queryByText('The receipt goes into a queue.')).toBeNull()
    await waitFor(() => expect(comments[0].isNew).toBe(false))
  })

  it('should say what was changed without a comment, and undo that alone', async () => {
    const { user, panel } = await showComments()
    await waitFor(() => expect(screen.getByText(/also beyond your comments/)).toBeTruthy())
    const apart = within(await panel.findByRole('region', { name: 'Changed without a comment' }))
    expect(apart.getByText('The receipt goes into a queue.')).toBeTruthy()

    await user.click(apart.getByRole('button', { name: 'Undo this change' }))

    expect(await apart.findByText('You undid this.')).toBeTruthy()
    await waitFor(() => expect(textOf(item)).toBe('The price takes two seconds.\n\nThe bank stays as it is.'))

    await user.click(apart.getByRole('button', { name: 'Fine' }))
    await waitFor(() => expect(panel.queryByRole('region', { name: 'Changed without a comment' })).toBeNull())
  })

  it('should ask before it undoes what the person edited since', async () => {
    const now = second.replace('takes two seconds', 'takes two short seconds')
    item = { ...item, details: { ...item.details, content: { kind: 'document', text: now, screens: 'headings' } } }
    const { user, panel } = await showComments()
    const open = within(await panel.findByRole('list', { name: 'Open comments' }))

    await user.click(await open.findByRole('button', { name: 'Undo this change' }))
    const edited = within(open.getByRole('group', { name: 'You edited this too' }))
    expect(edited.getByText('The price takes two short seconds.')).toBeTruthy()
    expect(textOf(item)).toBe(now)
    await user.click(edited.getByRole('button', { name: 'Use what it said before' }))

    await waitFor(() => expect(textOf(item)).toBe(second.replace('two', 'four')))
  })

  it('should answer, close, open again and delete a comment', async () => {
    const { user, panel } = await showComments()
    await user.click(await panel.findByRole('button', { name: 'seconds' }))
    await user.type(panel.getByRole('textbox', { name: 'Answer' }), 'And at night?')
    await user.click(panel.getByRole('button', { name: 'Answer' }))
    expect((await panel.findByText('And at night?')).closest('li')?.textContent).toContain('You')

    await user.click(panel.getByRole('button', { name: 'Close' }))
    await user.click(await panel.findByRole('button', { name: '1 closed comment' }))
    expect(marked()).toEqual([])
    await user.click(panel.getByRole('button', { name: 'Open again' }))
    await waitFor(() => expect(marked()).toEqual(['seconds']))

    await user.click(panel.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete…' }))
    await user.click(await screen.findByRole('button', { name: 'Delete comment' }))
    expect(await panel.findByText('No comments yet')).toBeTruthy()
  })

  it('should comment on the whole document', async () => {
    comments = []
    const { user, panel } = await showComments()
    await user.click(panel.getByRole('radio', { name: 'Comments' }))

    await user.click(panel.getByRole('button', { name: 'Comment on the whole document' }))
    await user.keyboard('Too long{Meta>}{Enter}{/Meta}')

    await waitFor(() => expect(comments).toMatchObject([{ words: null, text: 'Too long' }]))
  })

  it('should be usable with assistive technology', async () => {
    const { panel } = await showComments()
    await panel.findByRole('region', { name: 'Changed without a comment' })

    const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })

    expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
  })
})
