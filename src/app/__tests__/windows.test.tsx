import { mockIPC } from '@tauri-apps/api/mocks'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type * as StatusBarModule from '@app/status-bar/status-bar'
import type { Screen, ScreenProps } from '@components/terminal/screen'
import { noteOtherWindows } from '@ipc/commands'
import type { Codebase } from '@ipc/types/codebase'
import type { NewsSince } from '@ipc/types/news-since'
import type { OpenTerminal } from '@ipc/types/open-terminal'
import type { Project } from '@ipc/types/project'
import type { RunningProgram } from '@ipc/types/running-program'
import type { Tracker } from '@ipc/types/tracker'
import type { WindowNews } from '@ipc/types/window-news'
import type { WindowStart } from '@ipc/types/window-start'
import type { Workspace } from '@ipc/types/workspace'
import { trackerTabId } from '@records/tracker/places'

/** A screen without a size, because jsdom lays nothing out. */
vi.mock('@components/terminal/screen', () => ({
  createScreen: ({ onSize }: ScreenProps): Screen => ({
    mount: () => {
      onSize(80, 24)
      return () => {}
    },
    write: () => Promise.resolve(),
    focus: () => {},
    hasFocus: () => false,
    dispose: () => {}
  })
}))

/** Whether the window cannot be drawn. */
const drawing = vi.hoisted(() => ({ fails: false }))

vi.mock('@app/status-bar/status-bar', async (original) => {
  const { StatusBar } = await original<typeof StatusBarModule>()
  return {
    StatusBar: (props: StatusBarModule.StatusBarProps) => {
      if (drawing.fails) {
        throw new RangeError('What a person wrote')
      }
      return <StatusBar {...props} />
    }
  }
})

const acme: Workspace = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1',
  revision: 1,
  name: 'Acme',
  initials: null,
  isPersonal: true,
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const checkout: Project = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01',
  workspaceId: acme.id,
  revision: 1,
  colour: 'teal',
  details: { name: 'Checkout speed', description: '', instructions: '' },
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-20T08:00:00Z'
}

const garden: Project = {
  ...checkout,
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e02',
  details: { name: 'Garden', description: '', instructions: '' }
}

const shop: Codebase = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec1',
  folder: '/Users/dana/shop',
  createdAt: '2026-12-01T08:00:00Z',
  readsWorktrees: false,
  pullRequestsOf: null
}

const docs: Codebase = {
  ...shop,
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec2',
  folder: '/Users/dana/docs'
}

const payments: Tracker = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed1',
  revision: 1,
  key: 'PAY',
  details: { name: 'Payments', usesSprints: false },
  columns: [{ id: 'todo', name: 'To do', meaning: 'to-do' }],
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const user = userEvent.setup()

let projects: Project[]

let opened: WindowStart[]

let ended: number

/** Whether a program runs in every terminal. */

/** The terminals that were opened in the core. */
let terminalIds: string[]

let running: RunningProgram[]

/** The terminals of other windows that the person went to. */
let goneTo: string[]

let news: WindowNews

let wake: () => void

/** Has the core tell the page something new. */
const tell = (change: Partial<WindowNews>) => {
  news = { ...news, ...change, version: news.version + 1 }
  wake()
}

beforeEach(() => {
  localStorage.clear()
  projects = [checkout, garden]
  opened = []
  ended = 0
  terminalIds = []
  running = []
  goneTo = []
  news = { version: 1, changes: 0, closings: 0, isAlone: false, shows: null }
  wake = () => {}
  mockIPC(async (command, payload) => {
    if (command.startsWith('plugin:')) {
      return false
    }
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [acme]
      case 'list_projects':
        return projects
      case 'read_last_saved':
        return { at: null }
      case 'open_window':
        opened.push(args as WindowStart)
        return null
      case 'end_window':
        ended++
        return null
      case 'watch_window':
        if ((args as NewsSince).version === news.version) {
          await new Promise<void>((resolve) => (wake = resolve))
        }
        return news
      case 'watch_agents':
      case 'read_terminal':
        return new Promise(() => {})
      case 'open_terminal':
        terminalIds.push((args as OpenTerminal).id)
        return null
      case 'list_running_programs':
        return running
      case 'go_to_terminal':
        goneTo.push((args as OpenTerminal).id)
        return true
      case 'resize_terminal':
      case 'close_terminal':
      case 'note_open':
      case 'tell_windows':
        return null
      case 'list_linked_folders':
        return []
      case 'list_codebases':
        return [shop, docs]
      case 'list_trackers':
        return [{ tracker: payments, open: 0, running: null, progress: { tickets: 0, underWay: 0, done: 0 } }]
      case 'read_board':
        return { tracker: payments, sprints: [], tickets: [] }
      default:
        if (command.startsWith('list_')) {
          return []
        }
        throw { kind: 'user', code: 'app.internal', message: command }
    }
  })
})

afterEach(() => {
  history.replaceState(null, '', '/')
  noteOtherWindows(false)
})

const title = () => screen.queryByRole('heading', { level: 1 })?.textContent

const beginAt = (start: Record<string, string>) =>
  history.replaceState(null, '', `/?${new URLSearchParams({ window: 'window-2', ...start }).toString()}`)

/** Shows the window beside another one, with a project. */
const showBeside = async () => {
  beginAt({ workspace: acme.id, project: checkout.id })
  render(<App />)
  await waitFor(() => expect(title()).toBe('Checkout speed'))
}

describe('a window that was opened beside another one', () => {
  it('should begin in its project, and change nothing of what the first one has open', async () => {
    const key = `open-in-${acme.id}`
    localStorage.setItem(key, JSON.stringify({ projectIds: [garden.id] }))

    await showBeside()

    expect(document.title).toBe('Checkout speed')
    const open = within(screen.getByRole('navigation', { name: 'Open projects' }))
    expect(open.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['Checkout speed', ''])
    expect(localStorage.getItem(key)).toBe(JSON.stringify({ projectIds: [garden.id] }))
  })

  it('should begin with the files of its codebase, and change nothing in the others', async () => {
    beginAt({ workspace: acme.id, project: checkout.id, codebase: docs.id })
    render(<App />)

    const code = await screen.findByRole('region', { name: 'Code' })
    expect(await within(code).findByText('docs')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Contents' })).toBe(null)
    const kept = Object.entries({ ...localStorage })
      .filter(([, value]) => String(value).includes(docs.id))
      .map(([key]) => key)
    expect(kept).toEqual([`window-2/open-codebase-${checkout.id}`])
  })

  it('should begin with its tracker, with all the room for the board', async () => {
    beginAt({
      workspace: acme.id,
      project: checkout.id,
      tab: trackerTabId({ trackerId: payments.id })
    })
    render(<App />)

    await waitFor(() => expect(title()).toBe('Payments'))
    expect(document.title).toBe('Checkout speed – Payments')
    expect(screen.queryByRole('region', { name: 'Trackers' })).toBe(null)

    await user.keyboard('{Shift>}{F4}{/Shift}')
    await waitFor(() => expect(opened[0]?.tabId).toBe(trackerTabId({ trackerId: payments.id })))
  })

  it('should offer what a tab shows to yet another one', async () => {
    beginAt({
      workspace: acme.id,
      project: checkout.id,
      tab: trackerTabId({ trackerId: payments.id })
    })
    render(<App />)
    fireEvent.contextMenu(await screen.findByRole('button', { name: 'Payments' }))
    await user.click(screen.getByRole('menuitem', { name: /^Open in new window/ }))
    await waitFor(() => expect(opened[0]?.projectId).toBe(checkout.id))
  })

  it('should read again what another window changed', async () => {
    await showBeside()

    projects = [{ ...checkout, details: { name: 'Faster checkout', description: '', instructions: '' } }]
    tell({ changes: 1 })

    await waitFor(() => expect(title()).toBe('Faster checkout'))
  })

  it('should leave a project that another window deleted', async () => {
    await showBeside()

    projects = [garden]
    tell({ changes: 1 })

    await waitFor(() => expect(document.title).toBe('Home'))
  })
})

describe('the next launch', () => {
  const tracker = trackerTabId({ trackerId: payments.id })
  const launch = (address: string) => {
    cleanup()
    history.replaceState(null, '', address)
    render(<App />)
  }
  const tabs = () =>
    within(screen.getByRole('main'))
      .queryAllByRole('button', { name: /^Close / })
      .map((button) => button.getAttribute('aria-label'))

  it('should bring a window back with its project, its tabs and its panels', async () => {
    beginAt({
      workspace: acme.id,
      project: checkout.id,
      tab: tracker
    })
    render(<App />)
    await waitFor(() => expect(title()).toBe('Payments'))

    launch('/?window=window-2&again=yes')
    await waitFor(() => expect(title()).toBe('Payments'))
    expect(document.title).toBe('Checkout speed – Payments')
    expect(screen.queryByRole('region', { name: 'Contents' })).toBe(null)

    // One alone begins with Home, and has the same open there.
    launch('/?window=window-2')
    const list = await screen.findByRole('listbox', { name: 'Projects' })
    expect(document.title).toBe('Home')
    await user.click(within(list).getByRole('option', { name: /^Checkout speed/ }))
    await waitFor(() => expect(title()).toBe('Payments'))

    // Another window that gets its label has nothing of it.
    launch(`/?window=window-2&workspace=${acme.id}`)
    await screen.findByRole('listbox', { name: 'Projects' })
    expect(localStorage.getItem(`window-2/open-in-${acme.id}`)).not.toContain(payments.id)
  })

  it('should bring back both sides, without what is gone', async () => {
    const gone = garden.id
    const place = {
      sides: [
        { tabs: [gone, tracker], itemId: tracker },
        { tabs: [gone], itemId: gone }
      ],
      at: 1
    }
    const open = {
      projectId: checkout.id,
      projectIds: [checkout.id],
      places: { [checkout.id]: place }
    }
    localStorage.setItem(`open-in-${acme.id}`, JSON.stringify(open))

    launch('/?window=main&again=yes')

    await waitFor(() => expect(title()).toBe('Payments'))
    await waitFor(() => expect(tabs()).toEqual(['Close Payments']))
  })

  it('should begin with Home when what was kept makes no sense, or its project is gone', async () => {
    const places = { '': 7, [checkout.id]: { sides: ['', null] } }
    for (const kept of [
      '{',
      '[]',
      JSON.stringify({ projectId: 1, projectIds: 'x', places }),
      JSON.stringify({ projectId: payments.id, projectIds: [payments.id] })
    ]) {
      localStorage.setItem(`open-in-${acme.id}`, kept)
      launch('/?window=main&again=yes')
      await screen.findByRole('listbox', { name: 'Projects' })
    }
  })
})

describe('to open another window', () => {
  it('should be offered for a project, by its menu on Home and by the keys in it', async () => {
    render(<App />)
    const list = await screen.findByRole('listbox', { name: 'Projects' })
    fireEvent.contextMenu(within(list).getByRole('option', { name: /^Garden/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Open in new window' }))
    const start = {
      workspaceId: acme.id,
      projectId: garden.id,
      tabId: null,
      codebaseId: null
    }
    await waitFor(() => expect(opened).toEqual([start]))

    await user.click(within(list).getByRole('option', { name: /^Garden/ }))
    await waitFor(() => expect(title()).toBe('Garden'))
    await user.keyboard('{Shift>}{F4}{/Shift}')
    await waitFor(() => expect(opened).toEqual([start, start]))
  })
})

const program = (id: string, more: Partial<RunningProgram> = {}): RunningProgram => ({
  id,
  program: 'claude',
  folder: 'shop',
  window: null,
  ...more
})

describe('to close one of several windows', () => {
  it('should end it without a question when nothing is lost', async () => {
    await showBeside()
    tell({ closings: 1 })
    await waitFor(() => expect(ended).toBe(1))
    expect(screen.queryByRole('alertdialog')).toBe(null)
  })

  it('should ask first when a program runs in one of its terminals', async () => {
    await showBeside()
    await user.click(screen.getByRole('button', { name: 'Terminal' }))
    await screen.findByRole('region', { name: 'Terminal' })
    running = [program(terminalIds[0])]

    tell({ closings: 1 })
    const question = () => screen.findByRole('alertdialog', { name: 'Close this window?' })
    expect((await question()).textContent).toContain(
      'claude still runs in the terminal “shop”, and ends with this window.'
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBe(null)
    expect(ended).toBe(0)

    tell({ closings: 2 })
    await question()
    await user.click(screen.getByRole('button', { name: 'Close window' }))
    await waitFor(() => expect(ended).toBe(1))
  })
})

describe('a window that failed while it was drawn', () => {
  /** Has the window fail at its next change. */
  const fail = async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    drawing.fails = true
    await user.click(screen.getByRole('button', { name: 'Contents' }))
    await screen.findByText(/^Something went wrong in Strander/)
    drawing.fails = false
  }

  it('should have its terminals as before once the person tries again, and open none', async () => {
    await showBeside()
    await user.click(screen.getByRole('button', { name: 'Terminal' }))
    await user.click(await screen.findByRole('button', { name: 'New terminal' }))
    await waitFor(() => expect(terminalIds).toHaveLength(2))

    await fail()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    const panel = within(await screen.findByRole('region', { name: 'Terminal' }))
    expect(panel.getByRole('button', { name: 'shop' })).toBeTruthy()
    expect(panel.getByRole('button', { name: 'shop (2)' })).toBeTruthy()
    expect(terminalIds).toHaveLength(2)
  })

  it('should ask before it closes with a program in it, also before the person tries again', async () => {
    await showBeside()
    await user.click(screen.getByRole('button', { name: 'Terminal' }))
    await screen.findByRole('region', { name: 'Terminal' })
    running = [program(terminalIds[0])]
    await fail()

    tell({ closings: 1 })

    await screen.findByRole('alertdialog', { name: 'Close this window?' })
    expect(ended).toBe(0)
  })
})

describe('the programs that run in terminals', () => {
  const panel = () => screen.queryByRole('region', { name: 'Terminal' })

  /** Opens terminals and hides them. */
  const openTerminals = async (count: number) => {
    await user.click(screen.getByRole('button', { name: 'Terminal' }))
    for (let more = 1; more < count; more++) {
      await user.click(await screen.findByRole('button', { name: 'New terminal' }))
    }
    await waitFor(() => expect(terminalIds).toHaveLength(count))
    await user.click(screen.getByRole('button', { name: 'Hide terminal' }))
    expect(panel()).toBe(null)
  }
  const soon = { timeout: 4000 }

  it('should be told while the terminal is hidden, and lead to it', async () => {
    await showBeside()
    await openTerminals(1)
    expect(screen.queryByText(/claude/)).toBe(null)
    running = [program(terminalIds[0])]

    const told = await screen.findByRole('button', { name: 'claude in shop' }, soon)
    expect(screen.getByRole('button', { name: 'Terminal, a program runs' })).toBeTruthy()
    await user.click(told)

    expect(panel()).toBeTruthy()
    running = []
    await waitFor(() => expect(screen.queryByText('claude in shop')).toBe(null), soon)
    expect(screen.getByRole('button', { name: 'Terminal' })).toBeTruthy()
  })

  it('should be listed when there are several, with those of other windows', async () => {
    await showBeside()
    await openTerminals(2)
    const elsewhere = program(shop.id, { program: null, folder: null, window: 'Home' })
    running = [program(terminalIds[0]), program(terminalIds[1], { program: 'node' }), elsewhere]

    await user.click(await screen.findByRole('button', { name: '3 running' }, soon))
    const here = within(screen.getByRole('group', { name: 'This window' }))
    expect(here.getAllByRole('menuitem').map((one) => one.textContent)).toEqual(['claudeshop', 'nodeshop (2)'])
    await user.click(here.getByRole('menuitem', { name: 'claude' }))
    await waitFor(() => expect(panel()).toBeTruthy())
    expect(
      within(panel()!)
        .getByRole('button', { name: /^shop ?, a program runs in it$/ })
        .getAttribute('aria-current')
    ).toBe('true')

    await user.click(screen.getByRole('button', { name: '3 running' }))
    await user.click(screen.getByRole('menuitem', { name: 'A program' }))
    await waitFor(() => expect(goneTo).toEqual([shop.id]))
  })

  it('should mark no terminal of this window when only another one has any', async () => {
    running = [program(shop.id, { window: 'Garden' })]
    await showBeside()

    expect(await screen.findByRole('button', { name: 'claude in Garden · shop' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Terminal' })).toBeTruthy()
  })

  it('should show a terminal that another window leads to, and open none that is closed by now', async () => {
    await showBeside()
    await openTerminals(1)

    tell({ shows: { is: 'terminal', id: shop.id } })
    tell({ shows: { is: 'terminal', id: terminalIds[0] } })

    await waitFor(() => expect(panel()).toBeTruthy())
    expect(terminalIds).toHaveLength(1)
  })
})
