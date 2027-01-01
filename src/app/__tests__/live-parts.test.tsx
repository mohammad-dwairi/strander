import { mockIPC } from '@tauri-apps/api/mocks'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import { chooseCable, chooseTexture, chooseWidth } from '@components/appearance/appearance'
import type { CodeFilePlaces } from '@ipc/types/code-file-places'
import type { CodeFileRead } from '@ipc/types/code-file-read'
import type { CodeSearch } from '@ipc/types/code-search'
import type { CommandError } from '@ipc/types/command-error'
import type { CopyToSave } from '@ipc/types/copy-to-save'
import type { FoundRecord } from '@ipc/types/found-record'
import type { GitState } from '@ipc/types/git-state'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { OnePlace } from '@ipc/types/one-place'
import type { RecordOfWorkspace } from '@ipc/types/record-of-workspace'
import type { RecordSearch } from '@ipc/types/record-search'

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const dates = {
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`

const workspace = {
  id: id('ea1'),
  revision: 1,
  name: 'Personal',
  initials: null,
  isPersonal: true,
  ...dates
}

const project = {
  id: id('e01'),
  workspaceId: workspace.id,
  revision: 1,
  colour: 'teal',
  details: { name: 'Checkout speed', description: '' },
  ...dates
}

const teach = {
  ...project,
  id: id('e02'),
  details: { name: 'Teach consensus', description: '' }
}

const codebase = {
  id: id('ee0'),
  folder: '/Users/someone/code/shop',
  createdAt: dates.createdAt,
  readsWorktrees: false,
  pullRequestsOf: null
}

const item = {
  id: id('e11'),
  projectId: project.id,
  folderId: null,
  place: 1,
  revision: 1,
  ...dates
}

const PRICE = 'src/Price.java'

const columns = [
  { id: 'todo', name: 'To do', meaning: 'to-do' },
  { id: 'doing', name: 'In progress', meaning: 'doing' },
  { id: 'done', name: 'Done', meaning: 'done' }
] as const

const tracker = {
  id: id('ec1'),
  revision: 1,
  key: 'PAY',
  details: { name: 'Payments', description: '', usesSprints: false },
  columns: columns.map((column) => ({ ...column, limit: null })),
  ...dates
}

const ticket = (number: number, title: string, columnId: string) => ({
  id: id(`f0${number}`),
  number,
  kind: 'task',
  title,
  columnId,
  sprintId: null,
  parentId: null,
  priority: 'medium',
  points: null,
  labels: [],
  place: number,
  criteria: { met: 0, all: 0 },
  comments: 0,
  attachments: 0,
  pullRequests: [],
  revision: 1,
  ...dates
})

const other = { ...item, id: id('e12'), place: 2 }

const found = (
  id: string,
  title: string,
  what: FoundRecord['what'],
  projectId: string | null = project.id
): FoundRecord => ({ id, title, what, projectId, excerpt: null })

/** What a link can lead to, by its name. */
const records = [
  found(tracker.id, 'Payments', { type: 'tracker', key: 'PAY' }),
  found(other.id, 'Load test', { type: 'item', kind: 'document' }),
  found(id('e13'), 'Raft', { type: 'item', kind: 'document' }, teach.id),
  found(project.id, 'Checkout speed', { type: 'project' }, null),
  found(id('f01'), 'Retry a payment', {
    type: 'ticket',
    kind: 'task',
    name: 'PAY-1',
    trackerId: tracker.id
  })
]

const raft = { ...item, id: id('e13'), projectId: teach.id }

const TRACKER = `strander://tracker/${tracker.id}`

const OTHER = `strander://item/${other.id}`

/** What the document says, the files that are there, and what was saved. */
let text: string

let files: string[]

let linked: unknown[]

let saved: ItemChange[]

let copied: CopyToSave | undefined

/** Why a copy cannot be saved. */
let copyFailure: CommandError | undefined

let inEpic: unknown[]

/** What a file says on the disk, where it is not made up, and what it said in a commit. */
let onDisk: string | undefined

let inCommit: string | null

let gitState: Partial<GitState> | null

beforeEach(() => {
  copyFailure = undefined
  localStorage.clear()
  text = ''
  files = [PRICE, 'src/PriceList.java']
  saved = []
  copied = undefined
  inEpic = []
  onDisk = undefined
  inCommit = null
  gitState = null
  linked = [codebase]
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project, teach]
      case 'read_last_saved':
        return { at: null }
      case 'list_items':
        if ((args as OnePlace).projectId === teach.id) {
          return [{ ...raft, kind: 'document', title: 'Raft', linked: [] }]
        }
        return [
          { ...item, kind: 'document', title: 'Prices', linked: [] },
          { ...other, kind: 'document', title: 'Load test', linked: [] }
        ]
      case 'list_trackers':
        return [{ tracker, open: 2, running: null, progress: { tickets: 2, underWay: 1, done: 0 } }]
      case 'read_board':
        return {
          tracker,
          sprints: [],
          tickets: [
            ticket(1, 'Retry a payment', 'todo'),
            ticket(2, 'Show the fee', 'doing'),
            ticket(3, 'Take cards', 'done'),
            ...inEpic
          ]
        }
      case 'look_up_record':
        return records.find((record) => record.id === (args as RecordOfWorkspace).id) ?? null
      case 'find_records': {
        const { sought } = args as RecordSearch
        const of = (...types: string[]) => ({
          records: records.filter(
            ({ title, what }) => types.includes(what.type) && title.toLowerCase().includes(sought.toLowerCase())
          ),
          isCut: false
        })
        return {
          projects: of('project'),
          items: of('item'),
          tickets: of('tracker', 'ticket')
        }
      }
      case 'list_folders':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_apps':
        return []
      case 'read_git_state':
        return gitState
      case 'read_commit_file':
        return { before: null, after: inCommit }
      case 'list_linked_folders':
        return []
      case 'list_codebases':
        return linked
      case 'read_item':
        if ((args as ItemOfPlace).id === other.id) {
          return {
            ...other,
            details: {
              title: 'Load test',
              content: {
                kind: 'document',
                text: `It held.\n\n[Prices](strander://item/${item.id})`,
                screens: 'headings'
              }
            }
          }
        }
        return {
          ...item,
          details: {
            title: 'Prices',
            content: { kind: 'document', text, screens: 'headings' }
          }
        }
      case 'save_copy':
        if (copyFailure) {
          throw copyFailure
        }
        copied = args as CopyToSave
        return true
      case 'change_item': {
        const change = args as ItemChange
        saved.push(change)
        return { ...item, revision: 2, details: change.details }
      }
      case 'check_code_files':
        return (args as CodeFilePlaces).paths.map((path) => files.includes(path))
      case 'find_code_files':
        return {
          files: files
            .filter((path) => path.toLowerCase().includes((args as CodeSearch).sought))
            .map((path) => ({ path, marks: [] })),
          isCut: false
        }
      case 'read_code_file': {
        const { path } = args as CodeFileRead
        return { text: onDisk ?? `// ${path}\n`, stamp: '1', canWrite: true }
      }
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const open = async () => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click((await screen.findAllByText('Prices')).find((one) => one.closest('[role=row]'))!)
  return screen.findByRole('textbox', { name: 'Text' })
}

/** A press as the editor hears it. */
const press = (element: HTMLElement) => {
  fireEvent.mouseDown(element)
  fireEvent.mouseUp(element)
  fireEvent.click(element)
}

const written = () => saved.at(-1)?.details.content

const saves = (text: string) => waitFor(() => expect(written()).toMatchObject({ text }))

/** Opens the picker from "/" and types what is looked for. */
const lookFor = async (name: string) => {
  await user.keyboard('/link')
  await user.click(await screen.findByRole('option', { name: /^Link/ }))
  const dialog = await screen.findByRole('dialog', { name: 'Link to' })
  // Not key by key: with an effect that moves the chosen row, `user` sends a change of its own in the middle of a drawing.
  if (name) {
    fireEvent.change(within(dialog).getByRole('searchbox'), {
      target: { value: name }
    })
  }
  return dialog
}

describe('a link that stands alone', () => {
  it('should show a tracker as it is now, and open it', async () => {
    text = `Before\n\n[Pay](${TRACKER})\n\nAfter`
    await open()

    const part = await screen.findByRole('region', { name: 'Payments' })
    await within(part).findByText('Show the fee')
    expect(
      within(part)
        .getAllByRole('listitem')
        .map((row) => row.textContent)
    ).toEqual(['PAY-2Show the feeIn progress', 'PAY-1Retry a paymentTo do'])
    within(part).getByRole('img', { name: '1 of 3 are done' })

    await user.click(within(part).getByRole('button', { name: 'Payments' }))
    await screen.findByRole('button', { name: 'Close Payments' })
    expect(saved).toEqual([])
  })

  it('should show another part of a tracker when the person chooses it', async () => {
    text = `Before\n\n[Pay](${TRACKER})\n\nAfter`
    await open()
    const part = await screen.findByRole('region', { name: 'Payments' })
    await user.click(within(part).getByRole('button', { name: 'Link options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Under way' }))

    await saves(`Before\n\n[Pay](${TRACKER}?show=under-way)\n\nAfter`)
    expect(
      within(part)
        .getAllByRole('listitem')
        .map((row) => row.textContent)
    ).toEqual(['PAY-2Show the feeIn progress'])
  })

  it('should show how far each epic of a tracker is', async () => {
    inEpic = [
      { ...ticket(4, 'Pay faster', 'todo'), kind: 'epic' },
      { ...ticket(5, 'Keep it open', 'done'), parentId: id('f04') },
      { ...ticket(6, 'Ask once', 'todo'), parentId: id('f04') }
    ]
    text = `Before\n\n[Pay](${TRACKER}?show=progress)`
    await open()

    const part = await screen.findByRole('region', { name: 'Payments' })
    await within(part).findByText('Pay faster')
    expect(
      within(part)
        .getAllByRole('listitem')
        .map((row) => row.textContent)
    ).toEqual(['PAY-4Pay faster1 of 2', 'No epic1 of 3'])
  })

  it('should say in a plan how far the work of each phase is, and open it', async () => {
    records.push(
      found(id('f04'), 'Pay faster', {
        type: 'ticket',
        kind: 'epic',
        name: 'PAY-4',
        trackerId: tracker.id
      })
    )
    inEpic = [
      { ...ticket(4, 'Pay faster', 'todo'), kind: 'epic' },
      { ...ticket(5, 'Keep it open', 'done'), parentId: id('f04') },
      { ...ticket(6, 'Ask once', 'todo'), parentId: id('f04') }
    ]
    text = `Before\n\n<!-- phases -->\n| Phase | From | To | Work |\n| - | - | - | - |\n| Build | 2020-01-01 | 2020-02-01 | [x](strander://ticket/${id('f04')}) |\n| Gone | 2020-01-01 | 2020-02-01 | [x](strander://ticket/${id('f0f')}) |`
    await open()

    const link = await screen.findByRole('button', { name: 'PAY-4' })
    const plan = link.closest('figure')!
    expect(plan.textContent).toMatch(/Build\d+ days latePAY-4 · 1 of 2 done/)
    expect(plan.textContent).toMatch(/Gone1 Jan to 1 Feb$/)
    await user.click(link)
    await screen.findByRole('button', { name: /^Close .*PAY-4/ })
    expect(saved).toEqual([])
    records.pop()
  })

  it('should show what an item says, whose own links are only links', async () => {
    text = `[Load test](${OTHER})`
    await open()

    const part = await screen.findByRole('region', { name: 'Load test' })
    await within(part).findByText('It held.')
    expect(within(part).queryByRole('region')).toBeNull()
    expect(within(part).queryByRole('button', { name: 'Prices' })).toBeNull()
  })

  it('should show the start of a file of the code', async () => {
    text = '[Price.java](strander://code/shop/src/Price.java)'
    await open()

    const part = await screen.findByRole('region', { name: 'Price.java' })
    await waitFor(() => expect(part.textContent).toContain(`// ${PRICE}`))
  })

  it('should have a strand to each card only when the person wants a cable', async () => {
    text = `[Load test](${OTHER})\n\n[Pay](${TRACKER})`
    await open()
    await screen.findByRole('region', { name: 'Payments' })
    const strands = () =>
      new Set([...document.querySelectorAll('svg[data-cable] stop')].map((stop) => stop.getAttribute('style')))
    expect(document.querySelector('svg[data-cable]')).toBeNull()

    act(() => chooseCable(true))
    await waitFor(() =>
      expect(strands()).toEqual(
        new Set(['document', 'tracker'].map((kind) => `stop-color: var(--strand-kind-${kind}, var(--kind-${kind}));`))
      )
    )
    act(() => chooseCable(false))
    expect(document.querySelector('svg[data-cable]')).toBeNull()
  })

  it('should look as the person chose for it, and else as all documents do', async () => {
    text = 'One.'
    const page = (await open()).closest('article')!
    const ground = page.parentElement!
    const has = () => [
      ground.matches('[data-texture]'),
      page.matches('[data-cable]'),
      page.querySelector('svg[data-cable]') !== null
    ]
    const choose = async (section: string, name: string) => {
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Look' }))
      const group = await screen.findByRole('group', { name: section })
      await user.click(within(group).getByRole('menuitem', { name }))
    }
    const looks = (look: object) => waitFor(() => expect(written()).toMatchObject({ text: 'One.', look }))
    expect(has()).toEqual([false, false, false])

    await choose('Paper texture', 'On')
    await looks({ texture: true })
    expect(has()).toEqual([true, false, false])
    await choose('Cable to what it shows', 'Off')
    await looks({ texture: true, cable: false })

    act(() => {
      chooseCable(true)
      chooseTexture(true)
    })
    expect(has()).toEqual([true, false, false])
    await choose('Cable to what it shows', 'Default (on)')
    expect(has()).toEqual([true, true, true])
    await choose('Paper texture', 'Default (on)')
    act(() => {
      chooseCable(false)
      chooseTexture(false)
    })
    expect(has()).toEqual([false, false, false])

    // Its width, from the default to one of its own and back.
    const { dataset } = page
    expect(dataset.width).toBe('normal')
    await choose('Width', 'Wide')
    await looks({ width: 'wide' })
    act(() => chooseWidth('full'))
    expect(dataset.width).toBe('wide')
    await choose('Width', 'Default (full width)')
    expect(dataset.width).toBe('full')
    act(() => chooseWidth('normal'))
    expect(dataset.width).toBe('normal')
  })

  it('should say that what it leads to is gone', async () => {
    text = `[Old plan](strander://item/${id('eee')})`
    await open()

    const part = await screen.findByRole('region', { name: 'Old plan' })
    expect(part.textContent).toContain('not in the workspace any more')
    expect(within(part).queryByRole('button', { name: 'Old plan' })).toBeNull()
  })

  it('should be a link when the person says so, and a card again', async () => {
    text = `[Load test](${OTHER})`
    await open()
    const part = await screen.findByRole('region', { name: 'Load test' })

    // A press on the box and not on its name opens the menu.
    await user.click(await within(part).findByText('It held.'))
    expect((await screen.findAllByRole('menuitem')).map((row) => row.textContent)).toEqual([
      'Open',
      'Change…',
      'Copy link',
      'Preview',
      'Compact card',
      'Link'
    ])
    await user.click(screen.getByRole('menuitem', { name: 'Compact card' }))
    await saves(`[Load test](${OTHER}?as=card)`)
    expect(within(part).queryByText('It held.')).toBeNull()

    await user.click(within(part).getByRole('button', { name: 'Link options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Link' }))
    await saves(`[Load test](${OTHER}?as=link)`)
    expect(screen.queryByRole('region', { name: 'Load test' })).toBeNull()

    await user.click(await screen.findByRole('button', { name: 'Link options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Preview' }))
    await screen.findByRole('region', { name: 'Load test' })
    await saves(`[Load test](${OTHER})`)
  })
})

describe('a link to some lines of a file', () => {
  const was = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const link = (at: string, lines: string) => `[Price.java](strander://code/shop/src/Price.java?at=${at}#${lines})`
  const step = (link: string) => `<!-- walkthrough -->\n1. **It asks**\n\n   ${link}`
  const shown = async (words: string) => {
    const part = await screen.findByRole('region', { name: 'Price.java' })
    await waitFor(() => expect(part.textContent).toContain(words))
    return {
      part,
      lines: [...part.querySelectorAll('.cm-line')].map((line) => line.textContent)
    }
  }
  const clean = { head, changes: [], isCut: false }

  it('should show them where they are by now, in a step of a walkthrough', async () => {
    inCommit = 'one\ntwo\nthree\nfour\n'
    onDisk = 'new\nmore\none\ntwo\nthree\nfour\n'
    text = step(link(was, 'L2-L3'))
    await open()

    const { part, lines } = await shown('three')
    expect(lines).toEqual(['two', 'three'])
    expect(part.closest('li')!.textContent).toContain('It asks')
    expect(part.textContent).not.toContain('Changed since')
    expect(saved).toEqual([])
  })

  it('should say that they changed, show how, and take it that the text is still right', async () => {
    inCommit = 'one\ntwo\nthree\n'
    onDisk = 'new\none\n2\nthree\n'
    gitState = clean
    text = step(link(was, 'L2-L3'))
    await open()

    const { part, lines } = await shown('Changed since this was written')
    expect(lines).toEqual(['2', 'three'])
    await user.click(within(part).getByRole('button', { name: 'Show changes' }))
    expect((await shown('two')).lines).toEqual(['two', '2', 'three'])
    await user.click(
      await within(part).findByRole('button', {
        name: 'The text is still right'
      })
    )
    await saves(`<!-- walkthrough -->\n1. **It asks**\n\n   ${link(head, 'L3-L4')}`)
  })

  it('should wait with that until the file is committed', async () => {
    inCommit = 'one\n'
    onDisk = '1\n'
    gitState = { ...clean, changes: [{ path: PRICE, kind: 'modified' }] }
    text = link(was, 'L1')
    await open()

    const { part } = await shown('Not committed yet')
    expect(within(part).queryByRole('button', { name: 'The text is still right' })).toBeNull()
  })

  it('should say that the lines are gone, or that nobody knows the commit', async () => {
    inCommit = 'one\ntwo\nthree\n'
    onDisk = 'one\nthree\n'
    text = link(was, 'L2')
    await open()
    await shown('These lines are gone since this was written')
  })

  it('should show the lines with these numbers when the commit is not there', async () => {
    onDisk = 'one\ntwo\n'
    text = link(was, 'L2')
    await open()
    const { lines } = await shown('is not in this repository')
    expect(lines).toEqual(['two'])
  })
})

describe('a link in a sentence', () => {
  it('should open what it leads to, and say its name when that is another one', async () => {
    text = `See [the test](${OTHER}).`
    const area = await open()

    await waitFor(() => expect(area.textContent).toBe('See the test (Load test).'))
    press(area.querySelector<HTMLElement>('[data-record]')!)

    await screen.findByRole('button', { name: 'Close Load test' })
    expect(saved).toEqual([])
  })
})

describe('a link to another project', () => {
  const ask = () => screen.findByRole('dialog', { name: 'Go to another project?' })
  const isIn = (name: string) => screen.queryByRole('button', { name, current: 'page' })

  it('should ask before it leaves the one on screen, which the way back does not', async () => {
    text = `See [Raft](strander://item/${raft.id}).`
    const area = await open()
    const link = () => area.querySelector<HTMLElement>('[data-record]')!
    await waitFor(() => expect(link()).toBeTruthy())

    press(link())
    expect((await ask()).textContent).toContain('“Teach consensus”')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(isIn('Checkout speed')).toBeTruthy()

    press(link())
    await ask()
    await user.click(screen.getByRole('button', { name: 'Open project' }))
    await screen.findByRole('button', { name: 'Close Raft' })
    expect(isIn('Teach consensus')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.keyboard('{Meta>}[BracketLeft]{/Meta}')
    await screen.findByRole('button', { name: 'Close Prices' })
    expect(isIn('Checkout speed')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should ask from the name of a box and from its menu too', async () => {
    text = `[Raft](strander://item/${raft.id})`
    await open()
    const box = within(await screen.findByRole('region', { name: 'Raft' }))
    await user.click(box.getByRole('button', { name: 'Raft' }))
    await ask()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(box.getByRole('button', { name: 'Link options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Open' }))
    await ask()
    expect(isIn('Teach consensus')).toBeNull()
  })
})

describe('the menu of a link in a sentence', () => {
  const openMenu = async () => user.click(await screen.findByRole('button', { name: 'Link options' }))

  it('should show what it leads to below the sentence, which keeps the link', async () => {
    text = `See [the test](${OTHER}).`
    await open()
    await openMenu()
    expect(screen.queryByRole('menuitem', { name: 'Link' })).toBeNull()
    await user.click(await screen.findByRole('menuitem', { name: 'Compact card' }))

    await screen.findByRole('region', { name: 'Load test' })
    await saves(`See [the test](${OTHER}).\n\n[the test](${OTHER}?as=card)`)
  })

  it('should open what it leads to', async () => {
    text = `See [the test](${OTHER}).`
    await open()
    await waitFor(() => expect(document.querySelector('[data-record]')).toBeTruthy())
    await openMenu()
    await user.click(await screen.findByRole('menuitem', { name: 'Open' }))

    await screen.findByRole('button', { name: 'Close Load test' })
    expect(saved).toEqual([])
  })

  it('should open by its keys for a card that is selected', async () => {
    text = `[Load test](${OTHER})`
    const area = await open()
    await screen.findByRole('region', { name: 'Load test' })
    // The card is all of the text, so it is what is selected.
    fireEvent.keyDown(area, { key: 'F10', shiftKey: true })

    await screen.findByRole('menuitem', { name: 'Compact card' })
  })
})

describe('the choice of what to link to', () => {
  it('should offer everything, and make a card on an empty line', async () => {
    await user.click(await open())
    const dialog = await lookFor('pay')

    await waitFor(() =>
      expect(
        within(dialog)
          .getAllByRole('menuitem')
          .map((row) => row.textContent)
      ).toEqual(['Payments', 'PAY-1 Retry a payment'])
    )
    await user.keyboard('{Enter}')

    await screen.findByRole('region', { name: 'Payments' })
    await saves(`[Payments](${TRACKER})`)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should make a link within a line, also to a file', async () => {
    text = 'See'
    await user.click(await open())
    const dialog = await lookFor('pricelist')
    await user.click(await within(dialog).findByRole('menuitem', { name: /PriceList/ }))

    await saves('[PriceList.java](strander://code/shop/src/PriceList.java)See')
  })

  it('should take an address of the web', async () => {
    await user.click(await open())
    await lookFor('shop.example/prices')
    await user.keyboard('{Enter}')

    await saves('<https://shop.example/prices>')
  })

  it('should be there without a codebase, with what is near', async () => {
    linked = []
    await user.click(await open())
    const dialog = await lookFor('')

    within(dialog).getByRole('menuitem', { name: 'Payments' })
    within(dialog).getByRole('menuitem', { name: 'Load test' })
    expect(within(dialog).queryByRole('menuitem', { name: 'Prices' })).toBeNull()
  })

  it('should take a link away', async () => {
    text = `[Load test](${OTHER})`
    await open()
    const part = await screen.findByRole('region', { name: 'Load test' })
    await user.click(within(part).getByRole('button', { name: 'Link options' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Change…' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remove the link' }))

    await saves('Load test')
  })
})

describe('a copy for others', () => {
  it('should keep what a step shows in that step', async () => {
    text = `<!-- walkthrough -->\n1. **A**\n\n   [Pay](${TRACKER})\n\n   b\n2. **C**\n\n   [Price.java](strander://code/shop/src/Price.java#L1)`
    await open()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Save a copy…' }))
    const view = await screen.findByRole('dialog', { name: 'Save a copy' })
    await within(view).findByRole('checkbox', { name: 'Price.java' })
    await user.click(within(view).getByRole('radio', { name: /^Markdown/ }))
    await user.click(within(view).getByRole('button', { name: 'Save Markdown' }))

    await waitFor(() => expect(copied).toBeDefined())
    const lines = (copied!.copy as { text: string }).text.split('\n')
    expect(lines).toContain('   > - PAY-2 Show the fee (In progress)')
    expect(lines).toContain('   b')
    expect(lines.slice(-2)).toEqual(['2. **C**', ''])
  })

  const openCopy = async () => {
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Save a copy…' }))
    return within(await screen.findByRole('dialog', { name: 'Save a copy' }))
  }

  it('should say how much of each goes, and that code stays here', async () => {
    text = `[Pay](${TRACKER})\n\n[Price.java](strander://code/shop/src/Price.java)`
    await open()
    const view = await openCopy()

    const about = (name: string) =>
      document.getElementById(view.getByRole('checkbox', { name }).getAttribute('aria-describedby')!)?.textContent
    await waitFor(() => expect(about('Payments')).toMatch(/^\d+ items?, as (it is|they are) now$/))
    expect(about('Price.java')).toMatch(/stays here/)
  })

  it('should say that nothing goes with a text that shows nothing', async () => {
    text = 'Only words.'
    await open()
    const view = await openCopy()

    expect(view.getByText(/shows nothing else of Strander/)).toBeTruthy()
    expect(view.queryAllByRole('checkbox')).toEqual([])
  })

  it('should say beside the button that it was not saved, and try again', async () => {
    text = 'Only words.'
    copyFailure = { kind: 'internal', code: 'internal', message: '' }
    await open()
    const view = await openCopy()
    await user.click(view.getByRole('radio', { name: /^Markdown/ }))
    await user.click(view.getByRole('button', { name: 'Save Markdown' }))

    expect(await view.findByText('The copy was not saved')).toBeTruthy()
    copyFailure = undefined
    await user.click(view.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(copied?.title).toBe('Prices'))
  })

  it('should have what the document shows but code, until the person says so', async () => {
    text = `See [it](${OTHER}).\n\n[Pay](${TRACKER})\n\n[Price.java](strander://code/shop/src/Price.java)\n\nAfter`
    await open()
    const openCopy = async () => {
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Save a copy…' }))
      return screen.findByRole('dialog', { name: 'Save a copy' })
    }
    const root = document.documentElement
    const theme = root.dataset.theme

    const view = await openCopy()
    expect(root.dataset.theme).toBe('light')
    const code = await within(view).findByRole('checkbox', {
      name: 'Price.java'
    })
    expect(code).toHaveProperty('checked', false)
    await user.click(within(view).getByRole('radio', { name: /^Markdown/ }))
    await user.click(within(view).getByRole('button', { name: 'Save Markdown' }))

    await waitFor(() => expect(copied?.title).toBe('Prices'))
    const written = (copied!.copy as { text: string }).text
    expect(written).toMatch(/^# Prices\n\nSee it\.\n\n> \*\*Payments\*\*, as of /)
    expect(written).toContain('> - PAY-2 Show the fee (In progress)\n')
    expect(written).toMatch(/\n\nAfter\n$/)
    expect(written).not.toMatch(/Price\.java|strander:/)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Save a copy' })).toBeNull())
    expect(root.dataset.theme).toBe(theme)

    const again = await openCopy()
    await user.click(await within(again).findByRole('checkbox', { name: 'Price.java' }))
    await user.click(within(again).getByRole('radio', { name: /^Markdown/ }))
    await user.click(within(again).getByRole('button', { name: 'Save Markdown' }))
    await waitFor(() => expect((copied!.copy as { text: string }).text).toContain(`> \`\`\`\n> // ${PRICE}`))
  })
})
