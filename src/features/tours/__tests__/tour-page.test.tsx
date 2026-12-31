import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  text: `About ${title}. It [begins](strander://code/shop/${file}#L${lines?.[0] ?? 1}). See [the card](strander://code/shop/card.ts#L2).`,
  code: { file: `shop/${file}`, lines: lines && { from: lines[0], to: lines[1] }, commit, side: null }
})

const STEPS = [
  step('the button', 'pay.ts', [2, 3]),
  step('the price', 'price.ts', [1, 2]),
  step('the end', 'pay.ts', [4, 4]),
  step('a commit', 'card.ts', [1, 1], LOST),
  step('old code', 'old.ts', null),
  step('lost lines', 'price.ts', [6, 6]),
  { title: 'words alone', text: 'All is said here.', code: null }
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
const REST = ['prices', 'of', 'baskets', 'end']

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
  details: { title: 'How checkout works', content: { kind: 'tour', text: 'Five files.', pull: null, steps: STEPS } },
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
        openFiles={['shop/card.ts']}
        onOpenPull={vi.fn()}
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

/** The lines on screen, each that the step is about with a star, and each that is lit up with two. */
const lines = () =>
  [...document.querySelectorAll('.cm-line')].map((line) => {
    const mark = line.matches('.cm-litLine') ? '**' : line.matches('.cm-focusLine') ? '*' : ''
    return `${mark}${line.textContent}`
  })

const goTo = async (user: ReturnType<typeof userEvent.setup>, title: string) =>
  user.click(
    await within(await screen.findByRole('navigation', { name: 'Steps' })).findByRole('button', {
      name: new RegExp(title)
    })
  )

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

it('should lead from the opening through every step and back', async () => {
  const user = open()
  await screen.findByRole('heading', { name: 'How checkout works' })
  screen.getByText('Five files.')
  screen.getByText('7 steps, 4 files')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true)

  // Without a drawing, its steps stand beside what it is about.
  await user.click(within(screen.getByRole('list', { name: 'All steps' })).getByRole('button', { name: /the button/ }))
  await screen.findByRole('heading', { name: 'the button' })
  // They went one line down since.
  await waitFor(() => expect(lines()).toEqual(['new', 'one', '*two', '*three', 'four']))

  await user.keyboard('{ArrowRight}{ArrowRight}')
  await screen.findByRole('heading', { name: 'the end' })
  await waitFor(() => expect(lines()).toEqual(['new', 'one', 'two', 'three', '*four']))
  await user.click(screen.getByRole('button', { name: 'Previous' }))
  await screen.findByRole('heading', { name: 'the price' })

  await goTo(user, 'words alone')
  screen.getByText('All is said here.')
  expect(lines()).toEqual([])
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(true)
  await user.keyboard('{ArrowRight}')
  screen.getByRole('heading', { name: 'words alone' })
})

it('should light up the lines that words are about, and keep them once they are pressed', async () => {
  const user = open()
  await goTo(user, 'the button')
  await waitFor(() => expect(lines()).toContain('*two'))
  const words = screen.getByRole('button', { name: 'begins' })
  await user.hover(words)
  // The link names no commit, so its line is counted with those of the step.
  await waitFor(() => expect(lines()).toEqual(['new', 'one', '**two', '*three', 'four']))
  await user.unhover(words)
  await waitFor(() => expect(lines()).toContain('*two'))
  await user.click(words)
  await user.unhover(words)
  fireEvent.blur(words)
  expect(lines()).toContain('**two')
})

it('should bring in another file that the text leads to', async () => {
  const user = open()
  await goTo(user, 'the button')
  await waitFor(() => expect(lines()).toContain('*two'))
  screen.getByRole('button', { name: 'the card' }).focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(lines()).toEqual(['first', '**second']))
  expect(opened).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Open the file' }))
  expect(opened).toHaveBeenCalledWith('shop/card.ts', { from: 2, to: 2 })

  await user.click(screen.getByRole('button', { name: 'Back to pay.ts' }))
  await waitFor(() => expect(lines()).toContain('*two'))
})

it('should show what changed in the lines of a step, and take it that its text is still right', async () => {
  const user = open()
  await goTo(user, 'the price')
  await screen.findByText('The code changed since this was written.')
  await waitFor(() => expect(lines()).toEqual(['*ask', '*keep it', ...REST]))
  await user.click(screen.getByRole('button', { name: 'See the change' }))
  await waitFor(() => expect(lines()).toEqual(['*ask', '*keep', '*keep it', ...REST]))

  await user.click(await screen.findByRole('button', { name: 'The text is still right' }))
  await waitFor(() => expect(lines()).toEqual(['*ask', '*keep it', ...REST]))
  expect(screen.queryByText('The code changed since this was written.')).toBeNull()
  // The keys of the tour go on, though the button is gone.
  await user.keyboard('{ArrowLeft}')
  await screen.findByRole('heading', { name: 'the button' })
  await waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 5000 })
  const [[change]] = save.mock.calls as [[{ details: Item['details'] }]]
  const { content } = change.details
  expect(content.kind === 'tour' && content.steps[1]).toEqual({
    ...STEPS[1],
    // Its links were counted in the commit that the step had.
    text: STEPS[1].text.replace('price.ts#', `price.ts?at=${WAS}#`),
    code: { file: 'shop/price.ts', lines: { from: 1, to: 2 }, commit: HEAD, side: null }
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
  await goTo(user, 'lost lines. These lines are gone')
  await screen.findByText('These lines are gone since this was written.')
  await waitFor(() => expect(lines()).toEqual(['ask', 'keep it', ...REST]))

  await goTo(user, 'old code')
  await screen.findByText('The file is gone.')

  await goTo(user, 'a commit')
  await screen.findByText(/is not in this repository/)
  await waitFor(() => expect(lines()).toEqual(['*first', 'second']))
})

/** What was saved last of the steps. */
const savedSteps = async () => {
  await waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 5000 })
  const [change] = save.mock.lastCall as [{ details: Item['details'] }]
  const { content } = change.details
  return content.kind === 'tour' ? content.steps : []
}

it('should be written where it is read', async () => {
  const user = open()
  await goTo(user, 'the button')
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.type(screen.getByRole('textbox', { name: 'Title of the step' }), ' of the basket')
  // The arrows move the cursor there, and Return leads into the text.
  await user.keyboard('{ArrowRight}{Enter}')
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Text of the step' }))

  await user.click(screen.getByRole('button', { name: 'Done' }))
  await screen.findByRole('heading', { name: 'the button of the basket' })
  expect((await savedSteps())[0]).toEqual({ ...STEPS[0], title: 'the button of the basket' })
})

it('should get a new step behind the one on screen, with a file or with words alone', async () => {
  const user = open()
  await goTo(user, 'the button')
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.click(screen.getByRole('button', { name: 'Add a step' }))
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title of the step' }))
  await user.keyboard('The card')

  const files = within(screen.getByRole('region', { name: 'Choose a file' }))
  expect(files.getAllByRole('menuitem').map((row) => row.textContent)).toEqual([
    'card.tsshop',
    'pay.tsshop',
    'price.tsshop',
    'old.tsshop'
  ])
  await user.click(files.getByRole('menuitem', { name: /card/ }))
  await waitFor(() => expect(lines()).toEqual(['first', 'second']))
  screen.getByText('The whole file')
  const steps = await savedSteps()
  expect(steps).toHaveLength(8)
  expect(steps[1]).toEqual({
    title: 'The card',
    text: '',
    code: { file: 'shop/card.ts', lines: null, commit: null, side: null }
  })

  await user.click(screen.getByRole('button', { name: 'Add a step' }))
  await user.click(screen.getByRole('button', { name: 'No file' }))
  expect(lines()).toEqual([])
  screen.getByRole('button', { name: 'Choose a file' })
})

it('should lose a step without words at once, and any other only after a question', async () => {
  const user = open()
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  // Below the steps, and beside the dots.
  await user.click(screen.getAllByRole('button', { name: 'Add a step' })[0])
  await goTo(user, 'How checkout works')
  const rows = () => screen.getAllByRole('row').map((row) => row.getAttribute('aria-label'))
  expect(rows()).toHaveLength(8)
  await user.click(screen.getByRole('button', { name: 'Delete the step: A step without a name yet' }))
  expect(rows()).toHaveLength(7)

  await user.click(screen.getByRole('button', { name: 'Delete the step: the price' }))
  expect(rows).toThrow()
  await user.click(screen.getByRole('button', { name: 'Delete step' }))
  await waitFor(() => expect(rows()).toHaveLength(6))
  expect(rows()).not.toContain('the price')
})
