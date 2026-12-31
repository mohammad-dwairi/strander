import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FC, useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'

import { type FileLinks, FileLinksContext, type FileState } from '@components/links'
import type { Item } from '@ipc/types/item'
import type { TourStep } from '@ipc/types/tour-step'
import { createWritings } from '@records/item/writing/writings'
import { TourPage } from '../tour-page'

// Nothing is laid out here.
document.elementFromPoint = () => null

const WAS = 'a'.repeat(40)
const HEAD = 'b'.repeat(40)
const LOST = 'c'.repeat(40)

const place = { workspaceId: 'acme', projectId: 'checkout', id: 'tour' }

const step = (title: string, file: string, lines: [number, number] | null, commit: string | null = WAS): TourStep => ({
  title,
  text: `About ${title}. See [the card](strander://code/shop/card.ts#L2).`,
  file: `shop/${file}`,
  lines: lines && { from: lines[0], to: lines[1] },
  commit
})

const STEPS = [
  step('the button', 'pay.ts', [2, 3]),
  step('the price', 'price.ts', [1, 2]),
  step('the end', 'pay.ts', [4, 4]),
  step('a commit', 'card.ts', [1, 1], LOST),
  step('old code', 'old.ts', null),
  step('lost lines', 'price.ts', [6, 6])
]

const before: Readonly<Record<string, string>> = {
  'pay.ts': 'one\ntwo\nthree\nfour',
  'price.ts': 'ask\nkeep\nprices\nof\nbaskets\nforget\nend\n',
  'card.ts': 'first\nsecond'
}

const now: Readonly<Record<string, string>> = {
  'pay.ts': 'new\none\ntwo\nthree\nfour',
  'price.ts': 'ask\nkeep it\nprices\nof\nbaskets\nend\n',
  'card.ts': 'first\nsecond'
}

/** The lines of the prices that nothing was done to. */
const REST = ['prices', 'of', 'baskets', 'end', '']

let changes: { path: string; kind: string }[]

const save = vi.fn()

const opened = vi.fn()

const states = new Map<string, FileState>(
  ['pay.ts', 'price.ts', 'card.ts', 'old.ts'].map((file) => [`shop/${file}`, file in now ? 'there' : 'gone'])
)

const links: FileLinks = {
  states,
  foundIn: new Map(Object.keys(now).map((file) => [`shop/${file}`, 'shop'])),
  ask: () => {},
  open: opened
}

const item: Item = {
  id: place.id,
  projectId: place.projectId,
  folderId: null,
  place: 1,
  revision: 1,
  details: { title: 'How checkout works', content: { kind: 'tour', text: 'Five files.', steps: STEPS } },
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const width = { size: 348, first: 348, least: 220, most: 640, onChange: () => {} }

const Page: FC = () => {
  const [at, setAt] = useState(0)
  const [writings] = useState(() => createWritings({ read: vi.fn(), save, discard: vi.fn() }))
  return (
    <FileLinksContext value={links}>
      <TourPage place={place} writings={writings} at={at} onGo={setAt} width={width} />
    </FileLinksContext>
  )
}

const open = () => {
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  cache.setQueryData(['item', place.workspaceId, place.projectId, place.id], item)
  render(
    <QueryClientProvider client={cache}>
      <Page />
    </QueryClientProvider>
  )
  return userEvent.setup()
}

/** The lines on screen, each that the step is about with a star. */
const lines = () =>
  [...document.querySelectorAll('.cm-line')].map(
    (line) => `${line.matches('.cm-focusLine') ? '*' : ''}${line.firstChild?.textContent ?? ''}`
  )

const goTo = async (user: ReturnType<typeof userEvent.setup>, title: string) =>
  user.click((await screen.findAllByRole('button', { name: new RegExp(title) }))[0])

beforeEach(() => {
  changes = []
  save.mockReset().mockResolvedValue({ ...item, revision: 2 })
  opened.mockReset()
  mockIPC((command, payload) => {
    const { args } = payload as { args: { path: string; commit: string } }
    switch (command) {
      case 'read_code_file':
        return { text: now[args.path], stamp: '1', canWrite: true }
      case 'read_commit_file':
        if (args.commit === LOST) {
          throw { kind: 'user', code: 'git.unknown', message: '' }
        }
        return { before: null, after: args.commit === HEAD ? now[args.path] : before[args.path] }
      case 'read_git_state':
        return { head: HEAD, changes, isCut: false }
      default:
        return null
    }
  })
})

it('should lead from the full picture through every step and back', async () => {
  const user = open()
  await screen.findByRole('heading', { name: 'How checkout works' })
  screen.getByText('Five files.')
  const files = screen.getByRole('region', { name: 'Files of the tour' })
  expect(within(files).getAllByRole('heading', { level: 3 })).toHaveLength(4)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true)

  await user.click(screen.getByRole('button', { name: 'Next' }))
  screen.getByText('Step 1 of 6')
  // They went one line down since, and a sign says where the third step begins.
  await waitFor(() => expect(lines()).toEqual(['new', 'one', '*two', '*three', 'four']))
  await user.click(screen.getByRole('button', { name: 'Go to step 3: the end' }))
  screen.getByText('Step 3 of 6')
  await waitFor(() => expect(lines()).toEqual(['new', 'one', 'two', 'three', '*four']))

  await user.click(screen.getByRole('button', { name: 'Previous' }))
  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}')
  screen.getByText('Step 6 of 6')
  await user.click(screen.getByRole('button', { name: 'Start again' }))
  screen.getByRole('region', { name: 'Files of the tour' })
})

it('should show what changed in the lines of a step, and take it that its text is still right', async () => {
  const user = open()
  await goTo(user, 'the price')
  await screen.findByText('The code changed since this was written.')
  await waitFor(() => expect(lines()).toEqual(['*ask', '*keep', '*keep it', ...REST]))

  await user.click(await screen.findByRole('button', { name: 'The text is still right' }))
  await waitFor(() => expect(lines()).toEqual(['*ask', '*keep it', ...REST]))
  expect(screen.queryByText('The code changed since this was written.')).toBeNull()
  // The keys of the tour go on, though the button is gone.
  await user.keyboard('{ArrowLeft}')
  screen.getByText('Step 1 of 6')
  await waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 5000 })
  const [[change]] = save.mock.calls as [[{ details: Item['details'] }]]
  const { content } = change.details
  expect(content.kind === 'tour' && content.steps[1]).toEqual({
    ...STEPS[1],
    lines: { from: 1, to: 2 },
    commit: HEAD
  })
})

it('should wait with that until the file is committed', async () => {
  changes = [{ path: 'price.ts', kind: 'modified' }]
  const user = open()
  await goTo(user, 'the price')
  await screen.findByText('Not committed yet')
  expect(screen.queryByRole('button', { name: 'The text is still right' })).toBeNull()
})

it('should say when lines, a file or a commit are gone', async () => {
  const user = open()
  await screen.findByText('4 to look at')
  await goTo(user, 'lost lines')
  await screen.findByText('These lines are gone since this was written.')
  await waitFor(() => expect(lines()).toEqual(['ask', 'keep it', ...REST]))

  await goTo(user, 'old code')
  expect(await screen.findAllByText('The file is gone.')).toHaveLength(2)

  await goTo(user, 'a commit')
  await screen.findByText(/is not in this repository/)
  await waitFor(() => expect(lines()).toEqual(['*first', 'second']))
})

it('should let the person look around, while the tour waits', async () => {
  const user = open()
  await goTo(user, 'the button')
  await waitFor(() => expect(lines()).toContain('*two'))
  await user.click(screen.getByText('the card'))
  await screen.findByText('You are looking around. The tour waits at step 1.')
  await waitFor(() => expect(lines()).toEqual(['first', '*second']))
  expect(opened).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Open the file without the tour' }))
  expect(opened).toHaveBeenCalledWith('shop/card.ts', { from: 2, to: 2 })

  await user.click(screen.getByRole('button', { name: 'Back to step 1' }))
  await waitFor(() => expect(lines()).toContain('*two'))
})
