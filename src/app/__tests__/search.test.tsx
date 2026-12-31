import { mockIPC } from '@tauri-apps/api/mocks'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import type { FoundRecord } from '@ipc/types/found-record'
import type { RecordSearch } from '@ipc/types/record-search'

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

const scratch = {
  id: id('c01'),
  workspaceId: workspace.id,
  projectId: null,
  folderId: null,
  place: 1,
  revision: 1,
  kind: 'scratch',
  title: 'Ask Dana',
  parts: [],
  linked: [],
  ...dates
}

const found = (last: string, more: Partial<FoundRecord>): FoundRecord => ({
  id: id(last),
  projectId: project.id,
  what: { type: 'item', kind: 'document' },
  title: 'A price plan',
  excerpt: null,
  ...more
})

/** What there is to find, what is linked, and what was looked for in the records. */
let items: FoundRecord[]

let tickets: FoundRecord[]

let codebases: object[]

let workspaces: object[]

/** The windows that were opened. */
let opened: unknown[]

let searches: RecordSearch[]

let held: Promise<void> | undefined

let failure: object | undefined

beforeEach(() => {
  localStorage.clear()
  items = [
    found('c01', {
      projectId: null,
      what: { type: 'item', kind: 'scratch' },
      title: 'Ask Dana',
      excerpt: 'What is the price of it'
    })
  ]
  tickets = [
    found('d01', {
      what: {
        type: 'ticket',
        kind: 'bug',
        name: 'PAY-12',
        trackerId: id('f01')
      },
      title: 'The price is wrong'
    })
  ]
  codebases = []
  workspaces = [workspace]
  opened = []
  searches = []
  held = undefined
  failure = undefined
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return workspaces
      case 'open_window':
        opened.push(args)
        return null
      case 'find_window':
        return false
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'read_git_state':
        return null
      case 'list_linked_folders':
        return []
      case 'list_codebases':
        return codebases
      case 'read_notifications':
      case 'watch_agents':
        return new Promise(() => {})
      case 'list_items':
        return (args as RecordSearch).projectId ? [] : [scratch]
      case 'read_item':
        return {
          ...scratch,
          details: {
            title: scratch.title,
            content: { kind: 'scratch', text: 'What is the price of it' }
          }
        }
      case 'find_code_files':
        return Promise.resolve(held).then(() => ({
          files: [{ path: 'src/Price.java', marks: [[4, 9]] }],
          isCut: false
        }))
      case 'find_code_lines':
        return {
          lines: Array.from({ length: 7 }, (_, index) => ({
            path: 'src/Price.java',
            line: index + 1,
            at: [0, 5],
            text: 'price();',
            marks: [[0, 5]]
          })),
          isCut: false
        }
      case 'read_code_file':
        return { text: 'price();\n', stamp: '1', canWrite: true }
      case 'find_records': {
        const search = args as RecordSearch
        searches.push(search)
        if (failure) {
          throw failure
        }
        const has = search.sought !== 'nothing'
        const isOfAll = search.projectId === null
        const group = (records: FoundRecord[]) => ({
          records: has ? records : [],
          isCut: false
        })
        return {
          projects: group(
            isOfAll
              ? [
                  found('e01', {
                    projectId: null,
                    what: { type: 'project' },
                    title: 'Checkout speed',
                    excerpt: 'Every price at once'
                  })
                ]
              : []
          ),
          items: group(items),
          tickets: group(tickets)
        }
      }
      case 'read_pulse':
        return { days: [], projects: [], sprints: [], late: [], lateCount: 0, places: [], lastFinished: [] }
      default:
        return []
    }
  })
})

const user = userEvent.setup()

const dialog = () => within(screen.getByRole('dialog', { name: 'Search' }))

const group = (name: string) => dialog().findByRole('group', { name })

const textsOf = (element: HTMLElement) =>
  within(element)
    .getAllByRole('option')
    .map(({ textContent }) => textContent)

const twice = '{Shift}{Shift}'

const start = async () => {
  const page = render(<App />)
  await screen.findByRole('option', { name: /Checkout/ })
  return page
}

const startInProject = async () => {
  await start()
  await user.click(screen.getByRole('option', { name: /Checkout/ }))
  await screen.findByRole('button', { name: 'Code' })
}

describe('the search in everything', () => {
  it('should look through the whole workspace on Home, say where each thing is, and open one with the keys', async () => {
    const { baseElement } = await start()
    await user.keyboard(`${twice}price`)

    expect(textsOf(await group('Projects'))).toEqual(['Checkout speedEvery price at once'])
    expect(textsOf(await group('Documents'))).toEqual(['Ask DanaWhat is the price of itHome'])
    const [ticket] = textsOf(await group('Trackers'))
    expect(ticket).toBe('PAY-12The price is wrongCheckout speed')
    expect(searches.at(-1)).toEqual({
      workspaceId: workspace.id,
      projectId: null,
      sought: 'price'
    })
    expect(dialog().queryByRole('radio', { name: /Files/ })).toBeNull()
    expect(dialog().getByText('In Home')).toBeTruthy()
    const { violations } = await axe.run(baseElement, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations).toEqual([])
    await user.keyboard('{ArrowDown}{Enter}')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await screen.findByDisplayValue('Ask Dana')
  })

  it('should lead to another workspace by its name, in this window or in a new one', async () => {
    workspaces = [workspace, { ...workspace, id: id('ea5'), name: 'Acme Labs', initials: null, isPersonal: false }]
    await start()
    await user.keyboard(twice)
    expect(textsOf(await group('Workspaces'))).toEqual(['ALAcme Labs⌃2'])
    await user.keyboard('lab acm')
    await group('Workspaces')
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    await waitFor(() => expect(opened).toEqual([expect.objectContaining({ workspaceId: id('ea5') })]))
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.keyboard(`${twice}acme`)
    await group('Workspaces')
    await user.keyboard('{Enter}')
    await screen.findByRole('heading', { name: 'Acme Labs', level: 1 })
    await user.keyboard(`${twice}home`)
    expect(textsOf(await group('Workspaces'))).toEqual(['Home⇧⌘H'])
  })

  it('should go to a project that was found', async () => {
    await start()
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await user.keyboard('price')
    await group('Projects')
    await user.keyboard('{Enter}')

    await screen.findByRole('button', { name: 'Code' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should look through the open project and its code, and lead from a few to all of a kind', async () => {
    codebases = [
      {
        id: id('ee0'),
        folder: '/Users/someone/code/shop',
        createdAt: dates.createdAt,
        readsWorktrees: false,
        pullRequestsOf: null
      }
    ]
    await startInProject()
    await user.keyboard(`${twice}price`)
    const lines = await group('Text in the code')
    await waitFor(() => expect(textsOf(lines)).toHaveLength(6))

    expect(textsOf(await group('Files'))).toEqual(['Price.javasrc'])
    expect(searches.at(-1)?.projectId).toBe(project.id)
    expect(dialog().queryByRole('group', { name: 'Projects' })).toBeNull()
    expect(dialog().getByText('In Checkout speed')).toBeTruthy()
    // Past the document, the ticket, the file and five lines.
    await user.keyboard('{PageDown}')
    expect(dialog().getByRole('option', { selected: true }).textContent).toBe('Show all 7')
    await user.keyboard('{Enter}')

    expect(dialog().getAllByRole('option')).toHaveLength(7)
    expect(dialog().getByRole('status').textContent).toBe('7 lines')
    expect(dialog().getByText('In shop')).toBeTruthy()
    expect(document.activeElement).toBe(dialog().getByRole('combobox'))
    await user.keyboard(twice)
    await group('Files')
  })

  it('should open the first row once everything above it is there', async () => {
    codebases = [
      {
        id: id('ee0'),
        folder: '/Users/someone/code/shop',
        createdAt: dates.createdAt,
        readsWorktrees: false,
        pullRequestsOf: null
      }
    ]
    items = []
    tickets = []
    let release = () => {}
    held = new Promise((resolve) => (release = resolve))
    await startInProject()
    await user.keyboard(`${twice}price{Enter}`)
    expect(dialog().queryAllByRole('option')).toHaveLength(0)
    release()

    await screen.findByRole('textbox', { name: 'Price.java' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should say that nothing was found, and what failed', async () => {
    await start()
    await user.keyboard(`${twice}nothing`)
    await dialog().findByText(/^Nothing in .+ has “nothing”$/)
    failure = { kind: 'internal', code: 'internal', message: '' }
    await user.keyboard('s')
    await dialog().findByRole('alert')
    expect(dialog().queryByText(/^Nothing in/)).toBeNull()
    failure = undefined
    await user.click(dialog().getByRole('button', { name: 'Try again' }))
    await group('Projects')
  })

  it('should open by two presses of the shift key alone', async () => {
    await start()
    await user.keyboard('{Shift>}a{/Shift}{Shift}')
    await user.keyboard('a{Shift}a{Shift}')
    fireEvent.keyDown(document.body, { key: 'Shift', metaKey: true })
    fireEvent.keyUp(document.body, { key: 'Shift' })
    expect(screen.queryByRole('dialog')).toBeNull()
    // The one before was the second of none.
    await user.keyboard('a{Shift}{Shift}')
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeTruthy()
  })
})
