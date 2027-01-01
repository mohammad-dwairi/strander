import { mockIPC } from '@tauri-apps/api/mocks'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import { readKeymap, resetAll } from '@components/keymap/keymap'
import type { NewItem } from '@ipc/types/new-item'
import type { NewProject } from '@ipc/types/new-project'
import type { NewWorkspace } from '@ipc/types/new-workspace'
import type { OneWorkspace } from '@ipc/types/one-workspace'
import type { Project } from '@ipc/types/project'
import type { ProjectChange } from '@ipc/types/project-change'
import type { ProjectDeletion } from '@ipc/types/project-deletion'
import type { Reminder } from '@ipc/types/reminder'
import type { UpdateState } from '@ipc/types/update-state'
import type { WindowSought } from '@ipc/types/window-sought'
import type { Workspace } from '@ipc/types/workspace'
import type { WorkspaceChange } from '@ipc/types/workspace-change'
import { menuName, menuNames } from './menu-names'

const acme: Workspace = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1',
  revision: 1,
  name: 'Acme',
  initials: null,
  isPersonal: false,
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const personal: Workspace = {
  ...acme,
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea2',
  name: 'Personal',
  initials: null,
  isPersonal: true
}

const checkout: Project = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01',
  workspaceId: personal.id,
  revision: 1,
  colour: 'teal',
  details: {
    name: 'Checkout speed',
    description: 'Checkout answers in under 400 ms',
    instructions: ''
  },
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-20T08:00:00Z'
}

const teach: Project = {
  ...checkout,
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e02',
  colour: 'red',
  details: {
    name: 'Teach consensus',
    description: 'I can teach Raft without slides',
    instructions: ''
  }
}

const garden: Project = {
  ...checkout,
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e03',
  workspaceId: acme.id,
  details: { name: 'Garden', description: 'Eat our own tomatoes in July', instructions: '' }
}

const dueReminder = (day: string): Reminder => ({
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e0a',
  revision: 1,
  details: { text: 'Call the bank', day, time: null },
  doneAt: null,
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
})

/** What the core holds, and the failure that the next call of a command meets. */
let workspaces: Workspace[]

let kept: Project[]

let failures: Record<string, string>

/** What was created, as it was asked for. */
let created: unknown[]

let isFull: boolean

/** The windows that were asked for, and which workspaces have one of their own. */
let opened: unknown[]

let sought: unknown[]

let noted: unknown[]

let windowsOf: string[]

/** The day of a reminder, when there is one. */
let dueOn: string | undefined

/** What the core knows of a newer Strander, and how often GitHub was asked. */
let update: UpdateState

let looks: number

beforeEach(() => {
  localStorage.clear()
  workspaces = [personal, acme]
  kept = [checkout, teach, garden]
  failures = {}
  created = []
  isFull = false
  opened = []
  sought = []
  noted = []
  windowsOf = []
  dueOn = undefined
  update = { current: '0.6.0', found: null, stage: { is: 'waiting' } }
  looks = 0
  const at = <Kept extends { id: string; revision: number }>(
    list: Kept[],
    kind: string,
    { id, revision }: { id: string; revision: number }
  ) => {
    const found = list.find((record) => record.id === id)
    const code = !found ? `${kind}.not-found` : found.revision !== revision && `${kind}.changed`
    if (code) {
      throw { kind: 'user', code, message: code }
    }
    return found!
  }
  mockIPC((command, payload) => {
    if (command === 'plugin:window|is_fullscreen') {
      return isFull
    }
    if (command === 'plugin:window|set_fullscreen') {
      isFull = (payload as { value: boolean }).value
      return null
    }
    const { args } = payload as { args: unknown }
    const code = failures[command]
    delete failures[command]
    if (code) {
      throw { kind: 'user', code, message: code }
    }
    switch (command) {
      case 'list_projects':
        return kept.filter(({ workspaceId }) => workspaceId === (args as OneWorkspace).workspaceId)
      case 'list_workspaces':
        return workspaces
      case 'read_ai_access':
        return { opensNew: true, places: [] }
      case 'read_last_saved':
        return { at: null }
      case 'list_folders':
      case 'list_items':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
        return []
      case 'list_reminders':
        return dueOn ? [dueReminder(dueOn)] : []
      case 'check_update':
        looks += 1
        return update
      case 'read_update':
        return update
      case 'open_window':
        opened.push(args)
        return null
      case 'find_window':
        sought.push(args)
        return windowsOf.includes((args as WindowSought).workspaceId ?? '')
      case 'note_window':
        noted.push(args)
        return null
      case 'create_item': {
        created.push(args)
        const { id, details } = args as NewItem
        const at = { projectId: null, folderId: null, place: 1, revision: 1 }
        const { createdAt, updatedAt } = acme
        return { id, details, ...at, createdAt, updatedAt }
      }
      case 'create_reminder':
        created.push(args)
        return { ...(args as object), revision: 1, doneAt: null }
      case 'create_workspace': {
        const workspace = { ...acme, ...(args as NewWorkspace) }
        workspaces = [...workspaces, workspace]
        return workspace
      }
      case 'change_workspace': {
        const { name, initials, ...change } = args as WorkspaceChange
        const workspace = at(workspaces, 'workspace', change)
        const changed = {
          ...workspace,
          name,
          initials,
          revision: workspace.revision + 1
        }
        workspaces = workspaces.map((other) => (other === workspace ? changed : other))
        return changed
      }
      case 'create_project': {
        const project: Project = {
          ...checkout,
          ...(args as NewProject)
        }
        created.push(args)
        kept = [...kept, project]
        return project
      }
      case 'change_project': {
        const change = args as ProjectChange
        const project = at(kept, 'project', change)
        const changed = {
          ...project,
          revision: project.revision + 1,
          details: change.details,
          colour: change.colour
        }
        kept = kept.map((other) => (other === project ? changed : other))
        return changed
      }
      case 'delete_project': {
        const project = at(kept, 'project', args as ProjectDeletion)
        kept = kept.filter((other) => other !== project)
        return null
      }
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const main = () => within(screen.getByRole('main'))

/** What is under a dialog cannot be reached until it closes. */
const mainAgain = async () => within(await screen.findByRole('main'))

const button = (name: string | RegExp) => main().getByRole('button', { name })

const description = () => field('Description (optional)')

const field = (name: string) => screen.getByRole('textbox', { name })

/** Starts Strander, which opens Personal, and goes to a project of it. */
const show = async (row?: string) => {
  render(<App />)
  await atHome()
  // The page lists them once they are read.
  if (row) {
    await screen.findByRole('listbox', { name: 'Projects' })
    await goTo(row)
  }
}

/** Goes to the page with all projects. */
const showAllProjects = async () => {
  await screen.findByRole('listbox', { name: 'Projects' })
  await openProjects()
  await user.click(screen.getByRole('menuitem', { name: 'All projects' }))
}

const atHome = () => screen.findByRole('textbox', { name: 'Write something down' })

/** Goes to a project that was open last, by the title bar's menu. */
const goTo = async (name: string) => {
  const tab = projectTab(name)
  if (tab) {
    return user.click(tab)
  }
  await openProjects()
  await user.click(screen.getByRole('menuitem', { name }))
}

const expectAccessible = async () => {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const rules = { 'color-contrast': { enabled: false } }
  const { violations } = await axe.run(document.body, { rules })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
}

const projectTab = (name: string) =>
  screen
    .queryAllByRole('navigation', { name: 'Open projects' })
    .flatMap((row) => within(row).queryAllByRole('button', { name }))
    .at(0)

/** The title bar's way to Home. */
const homeButton = () =>
  within(screen.getAllByRole('banner')[0]).getByRole('button', {
    name: 'Home'
  })

/** Goes to the workspace's home from a project, which stays open. */
const goHome = async () => {
  await user.click(homeButton())
}

const openProjects = () =>
  user.click(
    screen.getByRole('button', {
      name: /^Choose a project/
    })
  )

/** Picks what is done seldom, from the menu of the gear. */
const pickSetting = async (name: string) => {
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('menuitem', { name }))
}

const workspacesAtHome = async () => within(await main().findByRole('region', { name: 'Workspaces' }))

const cardOf = async (name: string) => (await workspacesAtHome()).findByRole('button', { name: new RegExp(`^${name}`) })

/** Goes to a workspace from Home, in the same window. */
const enter = async (name: string) => {
  await user.click(await cardOf(name))
  await waitFor(() => expect(title()).toBe(name))
}

/** Begins with the workspace that the window had when Strander ended with several windows. */
const comeBackTo = async ({ id }: Workspace) => {
  localStorage.setItem('last-workspace', id)
  history.replaceState(null, '', '/?window=main&again=yes')
  render(<App />)
  await screen.findByRole('listbox', { name: 'Projects' })
}

afterEach(() => history.replaceState(null, '', '/'))

const title = () => main().getByRole('heading', { level: 1 }).textContent

describe('the arrows in the title bar', () => {
  it('should be there until the person takes them out, also at the next launch', async () => {
    const arrows = () => screen.queryAllByRole('button', { name: /^(Back|Forward)$/ })
    await show('Checkout speed')
    expect(arrows()).toHaveLength(2)

    await pickSetting('Back and forward arrows')
    expect(arrows()).toEqual([])
    expect(localStorage.getItem('title-bar-arrows')).toBe('off')
    // The keys go on without them.
    await user.keyboard('{Meta>}[BracketLeft]{/Meta}')
    await atHome()

    await pickSetting('Back and forward arrows')
    expect(arrows()).toHaveLength(2)
  })
})

describe('the keyboard shortcuts', () => {
  const dialog = () => within(screen.getByRole('dialog', { name: 'Keyboard shortcuts' }))
  const add = (name: string) => user.click(dialog().getByRole('button', { name: `Add keys for ${name}` }))
  const has = (keys: string, name: string) =>
    dialog().queryByRole('button', { name: `Remove ${keys} from ${name}` }) !== null
  const recorded = () => dialog().queryAllByText('Press the keys…')
  const showGroup = (name: string) => user.click(dialog().getByRole('button', { name }))

  beforeEach(resetAll)
  afterEach(resetAll)

  it('should list all, and be found by names and by keys', async () => {
    await show()
    await pickSetting('Keyboard shortcuts…')
    await expectAccessible()
    const names = within(dialog().getByRole('navigation', { name: 'Groups' })).getAllByRole('button')
    expect(names[0].getAttribute('aria-current')).toBe('true')
    let listed = 0
    for (const name of names) {
      await user.click(name)
      listed += dialog().getAllByRole('listitem').length
    }
    expect(listed).toBeGreaterThan(90)

    await user.click(dialog().getByRole('searchbox'))
    await user.keyboard('closing')
    expect(dialog().queryAllByRole('listitem')).toEqual([])
    await user.clear(dialog().getByRole('searchbox'))
    await user.keyboard('terminal')
    expect(has('⌥F12', 'Terminal')).toBe(true)
    expect(has('⌘[', 'Back')).toBe(false)

    await user.click(dialog().getByRole('button', { name: 'Press keys to find' }))
    await user.keyboard('{Meta>}[BracketLeft]{/Meta}')
    expect(dialog().getAllByRole('listitem')).toHaveLength(1)
    expect(has('⌘[', 'Back')).toBe(true)
  })

  it('should give an action other keys at once, also at the next launch', async () => {
    await show('Checkout speed')
    await pickSetting('Keyboard shortcuts…')
    await add('Home')
    expect(recorded()).toHaveLength(1)
    await user.keyboard('{Meta>}{Shift>}j{/Shift}{/Meta}')
    expect(has('⇧⌘J', 'Home')).toBe(true)
    expect(recorded()).toEqual([])
    expect(document.activeElement).toBe(dialog().getByRole('button', { name: 'Add keys for Home' }))
    await user.click(dialog().getByRole('button', { name: 'Remove ⇧⌘H from Home' }))
    await user.click(dialog().getByRole('button', { name: 'Done' }))

    await user.keyboard('{Meta>}{Shift>}h{/Shift}{/Meta}')
    expect(title()).toBe('Checkout speed')
    await user.keyboard('{Meta>}{Shift>}j{/Shift}{/Meta}')
    await atHome()
    cleanup()
    readKeymap()

    await show('Checkout speed')
    await user.keyboard('{Meta>}{Shift>}j{/Shift}{/Meta}')
    await atHome()
  })

  it('should ask before keys are taken from something else, and give them back', async () => {
    await show()
    await pickSetting('Keyboard shortcuts…')
    await add('Home')
    await user.keyboard('{Meta>}n{/Meta}')
    expect(dialog().getByText('⌘N is used for New (Everywhere)')).toBeTruthy()
    expect(has('⌘N', 'Home')).toBe(false)
    await user.click(dialog().getByRole('button', { name: 'Use it here instead' }))
    expect(has('⌘N', 'Home')).toBe(true)
    expect(has('⌘N', 'New')).toBe(false)
    expect(dialog().getAllByRole('img', { name: 'Changed by you' })).toHaveLength(2)

    await user.click(dialog().getByRole('button', { name: 'Reset New' }))
    expect(dialog().queryAllByRole('img', { name: 'Changed by you' })).toEqual([])
    expect(has('⌘N', 'Home')).toBe(false)
    expect(has('⌘N', 'New')).toBe(true)
  })

  it('should refuse what macOS and writing need, and end with Escape alone', async () => {
    await show()
    await pickSetting('Keyboard shortcuts…')
    await add('Home')
    await user.keyboard('{Meta>}q{/Meta}')
    expect(dialog().getByText('macOS uses ⌘Q itself.')).toBeTruthy()
    await user.keyboard('k')
    expect(dialog().getByText('K types a sign. Add ⌘ or ⌃.')).toBeTruthy()
    expect(recorded()).toHaveLength(1)

    await user.keyboard('{Escape}')
    expect(recorded()).toEqual([])
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should say where the keys still do something else, and reset all after a question', async () => {
    await show()
    await pickSetting('Keyboard shortcuts…')
    await showGroup('Git')
    await add('Push')
    await user.keyboard('{Meta>}b{/Meta}')
    expect(dialog().getByText('In a text, ⌘B still does “Bold”.')).toBeTruthy()

    await user.click(dialog().getByRole('button', { name: 'Reset all…' }))
    expect(has('⌘B', 'Push')).toBe(true)
    await user.click(dialog().getByRole('button', { name: 'Reset 1 action' }))
    expect(has('⌘B', 'Push')).toBe(false)
  })

  it('should hide the panels, and show them again', async () => {
    await show('Checkout speed')
    const contents = () => screen.queryByRole('region', { name: 'Contents' })
    expect(contents()).toBeTruthy()
    await user.keyboard('{Meta>}{Shift>}{F12}{/Shift}{/Meta}')
    expect(contents()).toBeNull()
    await user.keyboard('{Meta>}{Shift>}{F12}{/Shift}{/Meta}')
    expect(contents()).toBeTruthy()
    await user.keyboard('{Meta>}[Digit1]{/Meta}')
    expect(contents()).toBeNull()
  })

  it('should open the settings with ⌘,', async () => {
    await show()
    await user.keyboard('{Meta>},{/Meta}')
    expect(screen.getByRole('menu', { name: 'Settings' })).toBeTruthy()
  })
})

describe('the first launch', () => {
  it('should be at Home, which is there already, with nothing to create or to choose first', async () => {
    workspaces = [personal]
    kept = []
    render(<App />)
    await atHome()

    expect(await screen.findByText(/Only you see Home\.$/)).toBeTruthy()
    await expectAccessible()
    await user.click(button(/^Create a project/))
    expect(screen.getByRole('dialog', { name: 'New project' })).toBeTruthy()
  })

  it('should say what to begin with until the person dismisses it, also when there are projects', async () => {
    render(<App />)
    const begin = () => main().queryByRole('region', { name: 'Begin with' })
    await atHome()
    await screen.findByRole('listbox', { name: 'Projects' })
    expect(within(begin()!).getAllByRole('button', { name: /^(Create|Connect) an? / })).toHaveLength(3)

    await user.click(button('Dismiss Begin with'))
    expect(begin()).toBeNull()
    cleanup()
    render(<App />)
    await atHome()
    await screen.findByRole('listbox', { name: 'Projects' })
    expect(begin()).toBeNull()

    await pickSetting('Arrange this page…')
    await user.click(button('Put Begin with back on this page'))
    await user.click(button('Done'))
    expect(begin()).toBeTruthy()
    await expectAccessible()
  })
})

describe('the workspaces', () => {
  /** What the bar at the top says of where the window is. */
  const bar = () => within(screen.getAllByRole('banner')[0])
  const start = { projectId: null, tabId: null, codebaseId: null }

  it('should be on Home, and each open in the same window without a question', async () => {
    await show()
    expect(bar().getByText('Home').closest('[aria-current]')).toBeTruthy()
    await user.click(await cardOf('Acme'))

    await waitFor(() => expect(title()).toBe('Acme'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opened).toEqual([])
    // Its name is a title there, and not a control.
    expect(bar().getByText('Acme').closest('button')).toBeNull()
    // What is only the person's own is at Home alone.
    expect(screen.queryByRole('textbox', { name: 'Write something down' })).toBeNull()
    await screen.findByRole('listbox', { name: 'Projects' })
    await expectAccessible()
    await openProjects()
    expect(screen.getByRole('menuitem', { name: 'Garden' })).toBeTruthy()
    expect(screen.queryByText('Checkout speed')).toBeNull()
  })

  it('should open in a new window with ⌘, by the pointer and by ↩, and leave Home as it is', async () => {
    await show()
    const card = await cardOf('Acme')
    await user.keyboard('{Meta>}')
    await user.click(card)
    await user.keyboard('{/Meta}')

    const inNew = { ...start, workspaceId: acme.id }
    await waitFor(() => expect(opened).toEqual([inNew]))
    card.focus()
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    await waitFor(() => expect(opened).toEqual([inNew, inNew]))
    await atHome()
  })

  it('should go to the window of one that has its own already', async () => {
    windowsOf = [acme.id]
    await show()
    await user.click(await cardOf('Acme'))

    await waitFor(() => expect(sought).toEqual([{ workspaceId: acme.id, itemId: null }]))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opened).toEqual([])
    await atHome()
  })

  it('should each lead to its page from what is in it, and back Home', async () => {
    await show()
    await enter('Acme')
    await screen.findByRole('listbox', { name: 'Projects' })
    await goTo('Garden')
    expect(title()).toBe('Garden')

    await user.click(bar().getByRole('button', { name: 'Acme, go to its page' }))
    expect(title()).toBe('Acme')

    await goTo('Garden')
    await user.click(homeButton())
    await atHome()

    // It begins with its page again, and what was open there still is.
    await enter('Acme')
    expect(projectTab('Garden')).toBeTruthy()
  })

  it('should not be where Strander starts, which is always Home', async () => {
    await show()
    await enter('Acme')
    cleanup()

    await show()

    expect(bar().queryByText('Acme')).toBeNull()
  })

  it('should come back where there were several windows, and not matter when it is gone', async () => {
    await comeBackTo(acme)
    expect(title()).toBe('Acme')
    cleanup()

    await comeBackTo({ ...acme, id: garden.id })
    await atHome()
  })

  it('should say with Home when a reminder is due there', async () => {
    dueOn = '2026-01-01'
    await show()
    expect(bar().queryByRole('button', { name: /^Home/ })).toBeNull()
    await enter('Acme')

    await user.click(await bar().findByRole('button', { name: 'Home, a reminder is due' }))
    await atHome()
  })

  it('should each have keys, which ask nothing', async () => {
    await show()
    await workspacesAtHome().then((list) => list.findByRole('button', { name: /^Acme/ }))
    await user.keyboard('{Control>}[Digit2]{/Control}')
    await waitFor(() => expect(title()).toBe('Acme'))

    await user.keyboard('{Control>}[Digit3]{/Control}')
    expect(title()).toBe('Acme')
    await user.keyboard('{Control>}[Digit1]{/Control}')
    await atHome()
  })

  it('should have a menu on Home, to open one in a new window and to rename it', async () => {
    await show()
    const card = await (await workspacesAtHome()).findByRole('button', { name: /^Acme/ })
    fireEvent.contextMenu(card)
    await user.click(screen.getByRole('menuitem', { name: 'Open in new window' }))
    await waitFor(() => expect(opened).toHaveLength(1))

    fireEvent.contextMenu(card)
    await user.click(screen.getByRole('menuitem', { name: 'Settings…' }))
    await user.clear(field('Name'))
    await user.type(field('Name'), 'Acme Labs{Enter}')
    await waitFor(async () => (await workspacesAtHome()).getByRole('button', { name: /^Acme Labs/ }))
    await atHome()
  })

  it('should be alone in a window of its own, with no way Home but the keys', async () => {
    history.replaceState(null, '', `/?window=window-2&workspace=${acme.id}`)
    render(<App />)
    await screen.findByRole('listbox', { name: 'Projects' })

    expect(title()).toBe('Acme')
    expect(noted).toEqual([{ workspaceId: acme.id }])
    expect(bar().queryByRole('button', { name: /^Home/ })).toBeNull()
    await expectAccessible()

    await user.keyboard('{Control>}[Digit1]{/Control}')
    await waitFor(() => expect(opened).toEqual([{ ...start, workspaceId: personal.id }]))
    expect(sought).toEqual([{ workspaceId: null, itemId: null }])
    expect(title()).toBe('Acme')
  })

  it('should create one beside the others, and go there', async () => {
    await show()
    const last = (await workspacesAtHome()).getAllByRole('listitem').at(-1)!
    await user.click(within(last).getByRole('button', { name: 'New workspace' }))
    await user.keyboard('{Enter}')
    expect(screen.getByText('Give the workspace a name.')).toBeTruthy()
    failures.create_workspace = 'app.internal'
    await user.type(field('Name'), 'Studio{Enter}')
    await screen.findByRole('alert')
    expect(workspaces).toHaveLength(2)

    await user.keyboard('{Enter}')

    await waitFor(async () => expect((await mainAgain()).getByText('Write something for all of Studio')))
    expect(title()).toBe('Studio')
    expect(workspaces).toHaveLength(3)
  })

  it('should say with each thing to create whether it is for the open project or for Home', async () => {
    await comeBackTo(acme)
    await goTo('Garden')
    await user.click(screen.getByRole('button', { name: 'New' }))

    const group = (name: string) => within(screen.getByRole('group', { name })).getAllByRole('menuitem').map(menuName)
    expect(group('In Garden')).toEqual([
      'Document',
      'Canvas',
      'Tour',
      'Tracker',
      'Page from HTML file…',
      'Folder',
      'Pinned note'
    ])
    expect(group('Linked from this Mac')).toEqual(['Codebase…', 'Linked folder…'])
    expect(group('In Home, only for you')).toEqual(['Scratch', 'Reminder'])
    await expectAccessible()
    await user.click(screen.getByRole('menuitem', { name: /^Scratch/ }))

    // It is on screen there at once.
    await waitFor(() =>
      expect(created).toEqual([expect.objectContaining({ workspaceId: personal.id, projectId: null })])
    )
    await waitFor(() => expect(bar().queryByText('Acme')).toBeNull())
    expect(localStorage.getItem('last-workspace')).toBe(personal.id)
  })

  it('should take a reminder for Home from anywhere, and leave the person where they are', async () => {
    await comeBackTo(acme)
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.click(screen.getByRole('menuitem', { name: 'Reminder' }))
    expect(screen.getByText(/Only you see it, on Home/)).toBeTruthy()
    expect(field('Time')).toBeTruthy()
    await expectAccessible()
    await user.type(field('What to think of'), ' Call the bank {Enter}')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(created).toEqual([
      expect.objectContaining({
        workspaceId: personal.id,
        details: expect.objectContaining({ text: 'Call the bank', time: null })
      })
    ])
    expect(title()).toBe('Acme')
  })

  it('should take a reminder for a day in the calendar', async () => {
    await comeBackTo(acme)
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.click(screen.getByRole('menuitem', { name: 'Reminder' }))
    await user.type(field('What to think of'), 'Renew the certificate')
    await user.click(screen.getByRole('radio', { name: 'Another day' }))
    await expectAccessible()
    await user.click(screen.getAllByRole('button', { name: 'Next' })[0])
    await user.click(screen.getByRole('button', { name: /\b15\b/ }))
    await user.click(screen.getByRole('button', { name: 'Set reminder' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(created).toEqual([
      expect.objectContaining({ details: expect.objectContaining({ day: expect.stringMatching(/-15$/) }) })
    ])
  })

  it('should say why the workspaces cannot be read, and try again', async () => {
    failures.list_workspaces = 'records.damaged'
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Strander left it untouched')

    await user.click(button('Try again'))

    await atHome()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('a workspace', () => {
  it('should have a page with its own projects, each with what it is about', async () => {
    await show()
    await showAllProjects()

    expect(title()).toBe('Projects')
    expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
      'CSCheckout speedCheckout answers in under 400 ms',
      'TCTeach consensusI can teach Raft without slides'
    ])
    await expectAccessible()
  })

  it('should be renamed, also after a change from elsewhere, which is told first', async () => {
    await show()
    await enter('Acme')
    await pickSetting('Workspace settings…')
    workspaces = [personal, { ...acme, revision: 4 }]
    await user.clear(field('Name'))
    await user.type(field('Name'), 'Acme Labs')
    // The letters follow the name until the person types some.
    expect(field('Badge')).toHaveProperty('value', 'AL')
    await user.clear(field('Badge'))
    await user.type(field('Badge'), 'Lx{Enter}')
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('changed after you opened it')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await mainAgain()
    await waitFor(() => expect(title()).toBe('Acme Labs'))
    expect(workspaces[1].initials).toBe('Lx')

    await pickSetting('Workspace settings…')
    await user.clear(field('Badge'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(workspaces[1].initials).toBeNull())
  })

  it('should say why its projects cannot be read, create none meanwhile, and try again', async () => {
    // A card of another workspace reads projects too, and only the first to ask is refused.
    workspaces = [personal]
    failures.list_projects = 'records.damaged'
    await show()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Strander left it untouched')
    expect(main().queryByRole('button', { name: 'New project' })).toBeNull()

    await user.click(button('Try again'))

    await screen.findByRole('listbox', { name: 'Projects' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should show the new day once midnight has passed', async () => {
    vi.useFakeTimers({
      now: new Date(2027, 0, 12, 23, 59, 30),
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      // What waits for something on screen does so with a timer too.
      shouldAdvanceTime: true
    })
    try {
      await show()
      expect(main().getByText('Tuesday, 12 January')).toBeTruthy()

      vi.advanceTimersByTime(30_000)

      await screen.findByText('Wednesday, 13 January')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('a new project', () => {
  const startProject = async () => {
    await screen.findByRole('listbox', { name: 'Projects' })
    await user.click(button('New project'))
  }

  it('should be created in the open workspace, and then be at its home', async () => {
    await show()
    await startProject()
    await user.type(field('Name'), 'First week')
    await user.type(description(), 'For new people.{Enter}{Enter}They ship.')
    await user.click(screen.getByRole('radio', { name: 'Gold' }))
    // What is in Home is only the person's, until they say something else.
    const forAi = screen.getByRole<HTMLInputElement>('switch', { name: 'AI can use this project' })
    expect(forAi.checked).toBe(false)
    await user.click(forAi)
    await expectAccessible()

    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await (await mainAgain()).findByRole('heading', { name: 'First week' })
    expect(main().getByText(/For new people/)).toBeTruthy()
    expect(created).toEqual([
      {
        workspaceId: personal.id,
        id: expect.any(String),
        details: {
          name: 'First week',
          description: 'For new people.\n\nThey ship.',
          instructions: ''
        },
        colour: 'gold',
        isOpenToAi: true
      }
    ])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should be open to AI outside of Home, where the person says so of projects they create later', async () => {
    history.replaceState(null, '', `/?window=window-2&workspace=${acme.id}`)
    render(<App />)
    await startProject()

    const forAi = await screen.findByRole<HTMLInputElement>('switch', { name: 'AI can use this project' })
    await waitFor(() => expect(forAi.checked).toBe(true))
  })

  it('should need a name', async () => {
    await show()
    await startProject()

    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(screen.getByText('Give the project a name.')).toBeTruthy()
    expect(created).toEqual([])
  })

  it('should keep what was typed when it fails', async () => {
    failures.create_project = 'app.internal'
    await show()
    await startProject()
    await user.type(field('Name'), 'First week{Enter}')
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await (await mainAgain()).findByRole('heading', { name: 'First week' })
    expect(created).toHaveLength(1)
  })
})

describe('a project', () => {
  it('should offer to change it in its settings alone, and get a description there', async () => {
    kept = [{ ...teach, details: { ...teach.details, description: '' } }]
    await show('Teach consensus')
    expect(
      screen
        .getAllByRole('button')
        .map((one) => one.getAttribute('aria-label') ?? one.textContent)
        .filter((name) => /edit|delete|rename|descri|more/i.test(name ?? ''))
    ).toEqual([])
    await expectAccessible()
    await pickSetting('Project settings…')
    await expectAccessible()
    await user.type(description(), 'Raft, by hand.')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await (await mainAgain()).findByText('Raft, by hand.')
  })

  it('should have instructions for AI in a panel of its own, which save themselves', async () => {
    await show('Teach consensus')
    await user.click(screen.getByRole('button', { name: 'Instructions for AI' }))
    const panel = within(screen.getByRole('region', { name: 'Instructions for AI' }))
    const text = () => panel.getByRole('textbox')
    await expectAccessible()

    await user.click(panel.getByRole('button', { name: 'Start with this example' }))
    expect(panel.queryByText('For example')).toBeNull()
    await user.clear(text())
    await user.type(text(), 'Ask first.{Enter}Be brief.')
    expect(panel.getByText('20 of 1,000 characters')).toBeTruthy()

    const teaching = () => kept.find(({ id }) => id === teach.id)!.details
    await waitFor(() => expect(teaching().instructions).toBe('Ask first.\nBe brief.'))
    await user.click(panel.getByRole('button', { name: 'Hide instructions for AI' }))
    expect(screen.queryByRole('region', { name: 'Instructions for AI' })).toBeNull()

    await pickSetting('Project settings…')
    await user.type(field('Name'), ' soon')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(teaching().name).toBe('Teach consensus soon'))
    expect(teaching().instructions).toBe('Ask first.\nBe brief.')
  })

  it('should get another colour in its settings, and keep the one it has on Cancel', async () => {
    const colour = () => document.documentElement.dataset.project
    await show('Teach consensus')
    const choose = async () => {
      await pickSetting('Project settings…')
      expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Red' }).checked).toBe(true)
      await user.click(screen.getByRole('radio', { name: 'Green' }))
    }

    await choose()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(colour()).toBe('red')

    await choose()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(colour()).toBe('green'))
    expect(kept.find(({ id }) => id === teach.id)?.colour).toBe('green')
  })

  it('should have no settings of a project on Home', async () => {
    await show()
    await user.click(screen.getByRole('button', { name: 'Settings' }))

    expect(screen.getAllByRole('menuitem').map(({ textContent }) => textContent)).toEqual([
      'Arrange this page…',
      'Check for updates…',
      'AI access…',
      'Keyboard shortcuts…',
      'Back and forward arrows',
      'Appearance',
      'Code theme',
      'Document defaults'
    ])
  })

  it('should mark the gear when there is a newer Strander, and show it when that is pressed', async () => {
    const found = { version: '0.7.0', notes: '* pins', startsEmpty: false }
    update = { ...update, found }
    await show()
    await user.click(await screen.findByRole('button', { name: 'Settings, an update is there' }))
    await expectAccessible()
    expect(looks).toBe(0)

    await user.click(screen.getByRole('menuitem', { name: 'Update to Strander 0.7.0…' }))

    expect((await screen.findByRole('dialog')).textContent).toContain('0.7.0')
    expect(looks).toBe(1)
  })

  it('should say in the menu how far a newer Strander is', async () => {
    const found = { version: '0.7.0', notes: '', startsEmpty: false }
    for (const [stage, gear, name] of [
      [{ is: 'downloading', percent: 4 }, 'Settings', 'Updating to Strander 0.7.0…'],
      [{ is: 'installed' }, 'Settings, an update is there', 'Restart for Strander 0.7.0…']
    ] as const) {
      update = { ...update, found, stage }
      await show()
      await user.click(await screen.findByRole('button', { name: gear }))
      expect(await screen.findByRole('menuitem', { name })).toBeTruthy()
      cleanup()
    }
  })

  it('should give the app and the code the colours that the person chooses', async () => {
    const choose = async (menu: string, name: string) => {
      await user.click(screen.getByRole('button', { name: 'Settings' }))
      await user.click(screen.getByRole('menuitem', { name: menu }))
      await user.click(await screen.findByRole('menuitem', { name }))
    }
    await show()
    const { dataset } = document.documentElement
    await choose('Appearance', 'Light')
    await choose('Code theme', 'GitHub')
    expect([dataset.theme, dataset.code]).toEqual(['light', 'github'])
    await expectAccessible()
    await choose('Appearance', 'Dark')
    await choose('Code theme', 'Strander')
    expect([dataset.theme, dataset.code]).toEqual(['dark', 'strander'])
  })

  it('should keep how documents look only when the person turns it on', async () => {
    const press = async (name: string) => {
      await user.click(screen.getByRole('button', { name: 'Settings' }))
      await user.click(screen.getByRole('menuitem', { name: 'Document defaults' }))
      await user.click(await screen.findByRole('menuitem', { name }))
    }
    const kept = () => ['document-texture', 'document-cable', 'document-width'].map((key) => localStorage.getItem(key))
    await show()
    expect(kept()).not.toContain('on')
    await press('Paper texture')
    expect(kept()).toEqual(['on', 'off', 'normal'])
    await press('Cable to what it shows')
    expect(kept()).toEqual(['on', 'on', 'normal'])
    await press('Full width')
    expect(kept()).toEqual(['on', 'on', 'full'])
    await press('Normal')
    await press('Paper texture')
    await press('Cable to what it shows')
    expect(kept()).toEqual(['off', 'off', 'normal'])
  })

  it('should have a home with its name and what it is about', async () => {
    await show('Checkout speed')

    expect(title()).toBe('Checkout speed')
    expect(main().getByText('Checkout answers in under 400 ms')).toBeTruthy()
    await expectAccessible()
  })

  it('should be edited, also after a change from elsewhere, which is told first', async () => {
    await show('Teach consensus')
    await pickSetting('Project settings…')
    kept = [checkout, { ...teach, revision: 7 }, garden]
    await user.clear(field('Name'))
    await user.type(field('Name'), 'Teach Raft{Enter}')
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('changed after you opened it')
    expect((field('Name') as HTMLInputElement).value).toBe('Teach Raft')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(kept[1].details.name).toBe('Teach Raft')
  })

  it('should be deleted once its name is typed, and lead back to Home', async () => {
    await show('Teach consensus')
    await pickSetting('Project settings…')
    await user.click(screen.getByRole('button', { name: 'Delete project…' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete “Teach consensus”?' }))
    await expectAccessible()
    await user.keyboard('{Enter}')
    expect(dialog.getByText(/This is not the name/)).toBeTruthy()
    await user.keyboard('teach{Enter}')
    expect(kept).toHaveLength(3)

    await user.clear(dialog.getByRole('textbox'))
    await user.keyboard(' Teach  consensus ')
    await user.click(dialog.getByRole('button', { name: 'Delete project' }))

    await mainAgain()
    await atHome()
    expect(kept).toEqual([checkout, garden])
    await openProjects()
    expect(screen.queryByText('Teach consensus')).toBeNull()
  })

  it('should keep what is typed in its settings when it is not deleted after all', async () => {
    await show('Teach consensus')
    await pickSetting('Project settings…')
    await user.type(field('Name'), ' well')
    await user.click(screen.getByRole('button', { name: 'Delete project…' }))

    await user.keyboard('{Escape}')

    expect((field('Name') as HTMLInputElement).value).toBe('Teach consensus well')
    expect(kept).toHaveLength(3)
  })
})

describe('hundreds of projects', () => {
  const nameOf = (at: number) => `Project ${at}`
  const inMenu = (group: string) =>
    within(screen.getByRole('group', { name: group }))
      .getAllByRole('menuitem')
      .map(({ textContent }) => textContent)
  const recents = async () => {
    await screen.findByRole('listbox', { name: 'Projects' })
    await openProjects()
    const names = inMenu('Recent projects')
    await user.keyboard('{Escape}')
    return names
  }
  const options = () => screen.getAllByRole('option').map(({ textContent }) => textContent)

  beforeEach(() => {
    kept = Array.from({ length: 300 }, (_, at) => ({
      ...checkout,
      id: `0193b5e2-7c4a-7d3e-9f21-${String(at).padStart(12, '0')}`,
      details: { name: nameOf(at), description: '', instructions: '' },
      updatedAt: new Date(Date.UTC(2026, 0, 1, at)).toISOString()
    }))
  })

  it('should have the six in the menu that the person opened last, before those that changed last', async () => {
    await show()
    expect(await recents()).toEqual([299, 298, 297, 296, 295, 294].map(nameOf))
    await goTo('Project 296')
    await user.click(homeButton())
    await goTo('Project 296')
    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'Close project' }))
    expect(await recents()).toEqual([296, 299, 298, 297, 295, 294].map(nameOf))

    cleanup()
    await show()

    expect(await recents()).toEqual([296, 299, 298, 297, 295, 294].map(nameOf))
  })

  it('should be on a page of their own, by name, found by typing, and opened with Return', async () => {
    await show()
    await showAllProjects()
    expect(title()).toBe('Projects')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')))
    expect(options().slice(0, 3)).toEqual(['P0', 'P1', 'P2'].map((mark) => `${mark}Project ${mark[1]}`))
    await expectAccessible()

    await user.keyboard('no such')
    expect(screen.getByText('No project has that name.')).toBeTruthy()
    await user.clear(screen.getByRole('searchbox'))
    await user.keyboard('project 123')
    expect(options()).toEqual(['P1Project 123'])
    await user.keyboard('{Enter}')

    expect(title()).toBe('Project 123')
  })

  it('should be reached from the title bar, whose menu has only the last ones', async () => {
    await show('Project 299')
    await openProjects()
    // The open one is in sight beside it.
    expect(screen.queryByRole('group', { name: 'Open projects' })).toBeNull()
    expect(inMenu('Recent projects')).toEqual([298, 297, 296, 295, 294, 293].map(nameOf))
    await expectAccessible()

    await user.click(screen.getByRole('menuitem', { name: 'All projects' }))

    expect(title()).toBe('Projects')
    expect(options()).toHaveLength(300)
    await user.click(screen.getByRole('option', { name: 'Project 7' }))
    expect(title()).toBe('Project 7')
  })

  it('should start without the last ones when what was kept is not a list', async () => {
    localStorage.setItem(`recent-projects-${acme.id}`, '{')

    await show()

    expect((await recents())[0]).toBe('Project 299')
  })
})

describe('the projects that are open', () => {
  const tabs = () =>
    within(screen.getByRole('navigation', { name: 'Open projects' }))
      .getAllByRole('button')
      .filter((tab) => !tab.getAttribute('aria-label'))
      .map(({ textContent }) => textContent)
  const current = () =>
    within(screen.getByRole('navigation', { name: 'Open projects' }))
      .getAllByRole('button')
      .find((tab) => tab.getAttribute('aria-current'))?.textContent
  const tabButton = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Open projects' }))
      .getAllByRole('button', { name: new RegExp(`^${name}`) })
      .find((button) => !button.getAttribute('aria-label'))!
  const openBoth = async () => {
    await show('Checkout speed')
    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'Teach consensus' }))
  }

  it('should each have a tab beside the workspace, which leads to it, also from its page', async () => {
    await show()
    expect(screen.queryByRole('navigation', { name: /Open/ })).toBeNull()
    await screen.findByRole('listbox', { name: 'Projects' })
    await goTo('Checkout speed')
    expect(tabs()).toEqual(['Checkout speed'])
    expect(homeButton()).toBeTruthy()
    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'Teach consensus' }))
    expect(tabs()).toEqual(['Checkout speed', 'Teach consensus'])
    expect(current()).toBe('Teach consensus')
    await expectAccessible()

    await user.click(homeButton())
    await atHome()
    expect(tabs()).toEqual(['Checkout speed', 'Teach consensus'])
    expect(current()).toBeUndefined()
    await goTo('Checkout speed')

    expect(title()).toBe('Checkout speed')
    expect(tabs()).toEqual(['Checkout speed', 'Teach consensus'])
  })

  it('should give the window the colour of the one on screen, and Home its own', async () => {
    const colour = () => document.documentElement.dataset.project
    await openBoth()
    expect(colour()).toBe('red')
    await user.click(projectTab('Checkout speed')!)
    expect(colour()).toBe('teal')
    await user.click(homeButton())
    await atHome()
    expect(colour()).toBeUndefined()
  })

  it('should give their place to a neighbour when they are closed, and at last to the workspace', async () => {
    await openBoth()
    await user.click(projectTab('Close Teach consensus')!)
    expect(title()).toBe('Checkout speed')

    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'Close project' }))

    await atHome()
    await openProjects()
    expect(screen.queryByRole('group', { name: 'Open projects' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Close project' })).toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: /Open/ })).toBeNull()
    expect(kept).toHaveLength(3)
  })

  it('should leave the one on screen when another is closed', async () => {
    await openBoth()

    await user.click(projectTab('Close Checkout speed')!)

    expect(title()).toBe('Teach consensus')
    expect(tabs()).toEqual(['Teach consensus'])
  })

  it('should be reached with ⌥⌘] and ⌥⌘[, around the ends', async () => {
    await openBoth()
    const next = () => user.keyboard('{Meta>}{Alt>}[BracketRight]{/Alt}{/Meta}')

    const previous = () => user.keyboard('{Meta>}{Alt>}[BracketLeft]{/Alt}{/Meta}')

    await next()
    expect(title()).toBe('Checkout speed')
    await previous()
    expect(title()).toBe('Teach consensus')
    await user.click(homeButton())
    await previous()
    expect(title()).toBe('Teach consensus')
    await user.click(homeButton())
    await next()
    expect(title()).toBe('Checkout speed')
  })

  it('should give way to Home with ⇧⌘H, but not behind a dialog', async () => {
    const home = () => user.keyboard('{Meta>}{Shift>}h{/Shift}{/Meta}')
    await show('Checkout speed')
    await pickSetting('Project settings…')
    await home()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(title()).toBe('Checkout speed')

    await home()

    await atHome()
    // From a page of Home it leads to its first one.
    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'All projects' }))
    expect(title()).toBe('Projects')
    await home()
    await atHome()
  })

  it("should be open again at the next launch, which starts at the workspace's home, without one that is gone", async () => {
    await openBoth()
    cleanup()
    kept = [teach, garden]

    await show()

    await atHome()
    expect(tabs()).toEqual(['Teach consensus'])
  })

  it('should stand in the order that the person gives them, also at the next launch', async () => {
    await openBoth()
    act(() => tabButton('Teach consensus').focus())
    await user.keyboard('{Meta>}{Alt>}{ArrowLeft}{/Alt}{/Meta}')
    expect(tabs()).toEqual(['Teach consensus', 'Checkout speed'])
    expect(current()).toBe('Teach consensus')
    cleanup()

    await show('Checkout speed')

    expect(tabs()).toEqual(['Teach consensus', 'Checkout speed'])
  })

  it('should never offer to create another from inside one', async () => {
    await show('Checkout speed')

    await user.keyboard('{Meta>}n{/Meta}')

    expect(menuNames()).toEqual([
      'Document',
      'Canvas',
      'Tour',
      'Tracker',
      'Page from HTML file…',
      'Folder',
      'Pinned note',
      'Codebase…',
      'Linked folder…',
      'Scratch',
      'Reminder'
    ])
  })
})

describe('the frame', () => {
  it('should make the contents wider and narrower, within limits, and keep their width', async () => {
    const edge = () => screen.getByRole('separator', { name: 'Resize contents' })
    const width = () => edge().getAttribute('aria-valuenow')
    const drag = (to: number) =>
      user.pointer([
        { keys: '[MouseLeft>]', target: edge(), coords: { clientX: 300 } },
        { target: edge(), coords: { clientX: to } },
        { keys: '[/MouseLeft]', target: edge(), coords: { clientX: to } }
      ])
    await show()
    expect(width()).toBe('258')
    await drag(350)
    expect(width()).toBe('308')
    edge().focus()
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}')
    expect(width()).toBe('324')

    cleanup()
    await show()

    expect(width()).toBe('324')
    await drag(-900)
    expect(width()).toBe('220')
    await drag(9000)
    expect(width()).toBe('640')
    await user.dblClick(edge())
    expect(width()).toBe('258')
  })

  it("should draw the window's buttons in full screen alone, where the Mac hides its own", async () => {
    await show()
    const close = () => screen.queryByRole('button', { name: 'Close window' })
    expect(close()).toBeNull()

    isFull = true
    window.dispatchEvent(new Event('resize'))
    await waitFor(() => expect(close()).toBeTruthy())
    await expectAccessible()
    await user.click(screen.getByRole('button', { name: 'Leave full screen' }))
    window.dispatchEvent(new Event('resize'))

    await waitFor(() => expect(close()).toBeNull())
  })

  it('should have the contents of what is open alone, and lead home and to other projects from the title bar', async () => {
    await show('Teach consensus')
    const rows = (name = 'Contents') =>
      within(screen.getByRole('treegrid', { name }))
        .getAllByRole('row')
        .map(({ textContent }) => textContent)
    expect(rows()).toEqual(['Overview'])

    await openProjects()
    await user.click(screen.getByRole('menuitem', { name: 'Checkout speed' }))
    expect(title()).toBe('Checkout speed')
    await goHome()

    await atHome()
    expect(rows('Home')).toEqual(['Today'])
  })

  it('should hide the contents, also at the next launch, and bring them back', async () => {
    await show()
    const home = () => screen.queryByRole('row', { name: 'Today' })
    await user.click(screen.getByRole('button', { name: 'Hide contents' }))
    expect(home()).toBeNull()
    cleanup()
    await show()
    expect(home()).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Contents' }))

    expect(home()).toBeTruthy()
  })

  it('should leave the drag of the window to the bar alone, never to a control in it', async () => {
    await show('Checkout speed')

    const regions = [...document.querySelectorAll('[data-tauri-drag-region]')]
    expect(regions).toHaveLength(2)
    expect(regions.filter((region) => region.matches('button'))).toEqual([])
  })
})

it('should say that the window failed, and log the kind of the error alone', async () => {
  const lines: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockIPC((command, payload) => {
    if (command === 'write_log') {
      lines.push(payload)
    }
    if (command === 'watch_agents') {
      return new Promise(() => {})
    }
    // A workspace without its dates breaks the drawing.
    return [{ details: null, name: 'What a person wrote' }]
  })

  render(<App />)

  expect((await screen.findByRole('alert')).textContent).toContain('What you saved is safe')
  expect(lines[0]).toEqual({
    args: {
      level: 'error',
      message: 'The window could not be drawn: RangeError'
    }
  })
})
