import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type FC, useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'

import { type FileLinks, FileLinksContext } from '@components/links'
import type { Item } from '@ipc/types/item'
import type { TourStep } from '@ipc/types/tour-step'
import { createWritings } from '@records/item/writing/writings'
import { TourPage } from '../tour-page'

// Nothing is laid out here.
document.elementFromPoint = () => null

const BASE = 'a'.repeat(40)
const WAS = 'b'.repeat(40)
const HEAD = 'c'.repeat(40)

const place = { workspaceId: 'acme', projectId: 'checkout', id: 'tour' }

const step = (title: string, file: string, from: number, to: number, side: 'before' | 'after' = 'after'): TourStep => ({
  title,
  text: 'It [waits here](strander://code/shop/pay.ts#L2) for [the queue](strander://code/shop/queue.ts#L1).',
  code: { file: `shop/${file}`, lines: { from, to }, commit: side === 'before' ? BASE : WAS, side }
})

const STEPS = [
  step('No more waiting', 'pay.ts', 2, 2),
  step('What it did', 'pay.ts', 2, 3, 'before'),
  step('Not in it', 'index.ts', 1, 1)
]

/** The texts of the files in each commit. */
const TEXTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  [BASE]: { 'pay.ts': 'charge\nrender\nmail\ndone\n', 'index.ts': 'pay\n' },
  [WAS]: { 'pay.ts': 'charge\nqueue\ndone\n', 'queue.ts': 'job\n', 'index.ts': 'pay\n' },
  [HEAD]: { 'pay.ts': 'charge\nlog\nqueue\ndone\n', 'queue.ts': 'job\n', 'index.ts': 'pay\n' }
}

let isOn: boolean

const save = vi.fn()

const openPull = vi.fn()

const links: FileLinks = { states: new Map(), foundIn: new Map(), ask: () => {}, open: vi.fn() }

const item: Item = {
  id: place.id,
  projectId: place.projectId,
  folderId: null,
  place: 1,
  revision: 1,
  details: {
    title: 'The receipt comes later',
    content: { kind: 'tour', text: 'Why.', pull: { repository: 'acme/shop', number: 48 }, steps: STEPS }
  },
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const Page: FC = () => {
  const [at, setAt] = useState(0)
  const [isWritten, setWritten] = useState(false)
  const [writings] = useState(() => createWritings({ read: vi.fn(), save, discard: vi.fn() }))
  return (
    <FileLinksContext value={links}>
      <TourPage
        place={place}
        writings={writings}
        at={at}
        onGo={setAt}
        isWritten={isWritten}
        onWrite={setWritten}
        openFiles={[]}
        onOpenPull={openPull}
      />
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

/** The lines on screen with what was done to each, those that the step is about with a star, and those that are lit up with two. */
const lines = () =>
  [...document.querySelectorAll<HTMLElement>('.cm-line')].map((line) => {
    const mark = line.matches('.cm-litLine') ? '**' : line.matches('.cm-focusLine') ? '*' : ''
    const change = { added: '+', removed: '-' }[line.dataset.change ?? ''] ?? ''
    return `${mark}${change}${line.textContent}`
  })

const goTo = async (user: ReturnType<typeof userEvent.setup>, title: string) =>
  user.click(
    await within(await screen.findByRole('navigation', { name: 'Steps' })).findByRole('button', {
      name: new RegExp(title)
    })
  )

const file = (path: string, additions: number, deletions: number) => ({
  path,
  pathBefore: null,
  kind: 'modified',
  additions,
  deletions,
  hunks: [{ before: 1, beforeCount: 4, after: 1, afterCount: 4 }]
})

beforeEach(() => {
  isOn = true
  save.mockReset().mockResolvedValue({ ...item, revision: 2 })
  openPull.mockReset()
  mockIPC((command, payload) => {
    const { args } = payload as { args: { path: string; base: string; head: string } }
    switch (command) {
      case 'list_codebases':
        return [
          {
            id: 'shop',
            folder: '/code/shop',
            createdAt: '',
            readsWorktrees: false,
            pullRequestsOf: isOn ? 'acme/shop' : null
          }
        ]
      case 'read_pull_request':
        return { number: 48, state: 'open', base: 'd'.repeat(40), head: HEAD }
      case 'list_pull_request_files':
        return {
          base: BASE,
          files: [file('pay.ts', 2, 2), file('queue.ts', 1, 0), file('pnpm-lock.yaml', 9, 1)],
          isCut: false
        }
      case 'read_pull_request_file':
        return { before: TEXTS[args.base][args.path] ?? null, after: TEXTS[args.head][args.path] ?? null }
      default:
        return null
    }
  })
})

it('should say which pull request it is of, and which files are not in it', async () => {
  const user = open()
  await user.click(await screen.findByRole('button', { name: '#48 in acme/shop' }))
  expect(openPull).toHaveBeenLastCalledWith('shop', 48, undefined)
  expect(screen.queryByRole('button', { name: 'pay.ts' })).toBeNull()
  await user.click(await screen.findByRole('button', { name: 'pnpm-lock.yaml' }))
  expect(openPull).toHaveBeenLastCalledWith('shop', 48, { path: 'pnpm-lock.yaml' })
})

it('should show what was changed in the lines, which are found again after another commit', async () => {
  const user = open()
  await goTo(user, 'No more waiting')
  await waitFor(() => expect(lines()).toEqual(['charge', '-render', '-mail', '+log', '*+queue', 'done']))
  expect(screen.queryByRole('status')).toBeNull()
})

it('should show lines that were taken out', async () => {
  const user = open()
  await goTo(user, 'What it did')
  await waitFor(() => expect(lines()).toEqual(['charge', '*-render', '*-mail', '+log', '+queue', 'done']))
})

it('should lead from words to a file that is not on this Mac', async () => {
  const user = open()
  await goTo(user, 'No more waiting')
  await user.click(await screen.findByRole('button', { name: 'the queue' }))
  await waitFor(() => expect(lines()).toEqual(['**+job']))
})

it('should begin a comment on the lines, only where GitHub takes one', async () => {
  const user = open()
  await goTo(user, 'What it did')
  await user.click(await screen.findByRole('button', { name: 'Comment on these lines' }))
  expect(openPull).toHaveBeenLastCalledWith('shop', 48, {
    path: 'pay.ts',
    comment: { commit: HEAD, path: 'pay.ts', side: 'before', from: 2, to: 3 }
  })
  await goTo(user, 'Not in it')
  await waitFor(() => expect(lines()).toEqual(['*pay']))
  expect(screen.queryByRole('button', { name: 'Comment on these lines' })).toBeNull()
})

it('should say when the pull requests are not turned on', async () => {
  isOn = false
  const user = open()
  await goTo(user, 'No more waiting')
  expect((await screen.findByRole('status')).textContent).toContain('not turned on')
  expect(lines()).toEqual([])
})
