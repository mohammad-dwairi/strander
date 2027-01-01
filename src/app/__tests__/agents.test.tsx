import { mockIPC } from '@tauri-apps/api/mocks'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Screen, ScreenProps } from '@components/terminal/screen'
import type { Activity } from '@ipc/types/activity'
import type { ActivityOfPlace } from '@ipc/types/activity-of-place'
import type { Agent } from '@ipc/types/agent'
import type { AgentsState } from '@ipc/types/agents-state'
import type { AiAccess } from '@ipc/types/ai-access'
import type { Item } from '@ipc/types/item'
import type { ItemDetails } from '@ipc/types/item-details'
import type { PlaceForAi } from '@ipc/types/place-for-ai'
import type { PlacesForAi } from '@ipc/types/places-for-ai'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'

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

const NOW = new Date(2027, 0, 13, 10, 34)

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`

const at = (hour: number, minute: number) => new Date(2027, 0, 13, hour, minute).toISOString()

const dates = { createdAt: at(8, 0), updatedAt: at(8, 0) }

const workspace: Workspace = {
  ...{ id: id('ea1'), revision: 1, name: 'Personal', initials: null, isPersonal: true },
  ...dates
}

const project: Project = {
  ...{ id: id('e01'), workspaceId: workspace.id, revision: 1, colour: 'teal' },
  details: { name: 'Checkout speed', description: '', instructions: '' },
  ...dates
}

const goals = (text: string): ItemDetails => ({
  title: 'Under 400 ms',
  content: { kind: 'document', text, screens: 'headings' }
})

const before = goals('Price the basket.')

const after = goals('Price the basket.\n\nKeep it open.')

const place: ActivityOfPlace = {
  ...{ in: 'item', id: id('eb1'), kind: 'document', title: 'Under 400 ms' }
}

const claude: Agent = {
  ...{ id: id('ec1'), app: 'Claude Code', status: { is: 'working' } },
  at: at(10, 33),
  about: { workspaceId: workspace.id, projectId: project.id, place },
  ...{ summary: null, answered: null, isHere: true }
}

const changed: Activity = {
  ...{ id: 7, app: 'Claude Code', projectId: project.id, place },
  did: { do: 'change', parts: ['steps'] },
  ...{ undoneBy: null, isKept: false, at: at(10, 33) }
}

let state: AgentsState

let access: AiAccess

let activity: Activity[]

let item: Item

let asked: [command: string, args: unknown][]

let wake: () => void

/** What the core tells the page next. */
const become = (change: Partial<AgentsState>) =>
  act(async () => {
    state = { ...state, ...change, version: state.version + 1 }
    wake()
    // The page rests between two answers.
    await new Promise((resolve) => setTimeout(resolve, 80))
  })

/** Has the terminal say something. */
let say: (words: string) => void

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal('innerWidth', 1440)
  localStorage.clear()
  state = {
    ...{ version: 1, changes: 0, isOn: true, allowed: [], waiting: [] },
    commands: {
      claude: 'claude mcp add --scope user strander -- /Applications/Strander.app/strander-mcp',
      codex: 'codex mcp add strander -- /Applications/Strander.app/strander-mcp',
      other: '/Applications/Strander.app/strander-mcp'
    },
    agents: [],
    claims: []
  }
  access = {
    opensNew: true,
    places: [
      { workspaceId: workspace.id, projectId: null, isOpen: false },
      { workspaceId: workspace.id, projectId: project.id, isOpen: true },
      { workspaceId: id('ea2'), projectId: null, isOpen: true },
      { workspaceId: id('ea3'), projectId: null, isOpen: true }
    ]
  }
  activity = []
  item = {
    ...{ id: place.id, projectId: project.id, folderId: null, place: 1 },
    ...{ details: before, revision: 1, ...dates }
  }
  asked = []
  mockIPC(async (command, payload) => {
    const { args } = payload as { args: Record<string, unknown> }
    switch (command) {
      case 'read_terminal':
        return new Promise((resolve) => (say = (words) => resolve([...new TextEncoder().encode(words)])))
      case 'watch_agents':
        while (args.version === state.version) {
          await new Promise<void>((resolve) => (wake = resolve))
        }
        return state
      case 'list_workspaces':
        return [
          workspace,
          ...['Acme', 'Family'].map((name, at) => ({
            ...workspace,
            ...{ id: id(`ea${at + 2}`), name, initials: null, isPersonal: false }
          }))
        ]
      case 'list_projects':
        return args.workspaceId === workspace.id ? [project] : []
      case 'read_ai_access':
        return access
      case 'open_to_ai': {
        const { places, isOpen } = args as unknown as PlacesForAi
        asked.push([command, args])
        const isSaid = (place: PlaceForAi) =>
          places.some((said) => said.workspaceId === place.workspaceId && said.projectId === place.projectId)
        access = { ...access, places: access.places.map((place) => (isSaid(place) ? { ...place, isOpen } : place)) }
        return access
      }
      case 'open_new_to_ai':
        asked.push([command, args])
        access = { ...access, opensNew: args.isOpen as boolean }
        return access
      case 'read_last_saved':
        return { at: null }
      case 'list_items':
        return args.projectId
          ? [
              {
                ...{ id: item.id, folderId: null, place: 1, kind: 'document' },
                ...{ title: item.details.title, revision: item.revision },
                ...{ linked: [], updatedAt: item.updatedAt }
              }
            ]
          : []
      case 'list_folders':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_linked_folders':
      case 'list_codebases':
      case 'list_trackers':
      case 'list_linked_tickets':
        return []
      case 'read_item':
        return item
      case 'list_activity':
        return activity
      case 'read_change':
        return {
          ...{ app: changed.app, at: changed.at },
          states: { of: 'item', before, after }
        }
      case 'list_running_programs':
        return []
      default:
        asked.push([command, args])
        return null
    }
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const user = userEvent.setup()

const button = (name: string | RegExp) => screen.findByRole('button', { name })

const activityPanel = () => within(screen.getByRole('region', { name: 'Activity' }))

const askedFor = (command: string) => asked.filter(([name]) => name === command).map(([, args]) => args)

const openGoals = async () => {
  render(<App />)
  await user.click(await button('Choose a project'))
  await user.click(screen.getByRole('menuitem', { name: 'All projects' }))
  await user.click(await screen.findByRole('option', { name: /^Checkout speed/ }))
  await user.click(await screen.findByRole('row', { name: /^Under 400 ms/ }))
  await screen.findByRole('heading', { level: 1, name: 'Under 400 ms' })
}

const expectAccessible = async () => {
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false } }
  })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
}

describe('an app that asks to use Strander', () => {
  it('should be allowed by the person alone, who is told what it means', async () => {
    render(<App />)
    await screen.findByRole('heading', { level: 1 })

    await become({
      waiting: [{ name: 'Claude Code', covered: null }]
    })
    const dialog = within(
      await screen.findByRole('alertdialog', {
        name: 'Let “Claude Code” use Strander?'
      })
    )
    expect(dialog.getByText(/^It can read and change the projects that are open to AI\./)).toBeTruthy()
    expect(dialog.getByRole('region', { name: 'Where to start your agents' })).toBeTruthy()
    expect(dialog.getByText('1 of 1 project open to AI')).toBeTruthy()
    await expectAccessible()

    // Which ones these are is changed before the answer.
    await user.click(dialog.getByRole('button', { name: 'Change…' }))
    const places = within(screen.getByRole('dialog', { name: 'AI access' }))
    await user.click(await places.findByRole('checkbox', { name: 'Checkout speed' }))
    await user.click(places.getByRole('button', { name: 'Done' }))
    expect(askedFor('decide_agent')).toEqual([])
    expect(await dialog.findByText('0 of 1 project open to AI')).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Allow' }))

    expect(askedFor('decide_agent')).toEqual([{ app: 'Claude Code', isAllowed: true }])
    await become({ waiting: [] })
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('should be allowed once more when it can do more, with what is new', async () => {
    render(<App />)
    await screen.findByRole('heading', { level: 1 })

    await become({
      waiting: [{ name: 'Claude Code', covered: 1 }]
    })
    const dialog = within(
      await screen.findByRole('alertdialog', {
        name: 'Let “Claude Code” do more in Strander?'
      })
    )
    expect(dialog.getByText('Strander was updated, and apps can now also:')).toBeTruthy()
    expect(dialog.getByText(/^Create and change projects/)).toBeTruthy()
    await expectAccessible()
    await user.click(dialog.getByRole('button', { name: 'Allow' }))
    expect(askedFor('decide_agent')).toEqual([{ app: 'Claude Code', isAllowed: true }])
  })

  it('should be refused by a dialog that is left', async () => {
    render(<App />)
    await screen.findByRole('heading', { level: 1 })
    await become({
      waiting: [{ name: 'Codex', covered: null }]
    })
    await screen.findByRole('alertdialog')

    await user.keyboard('{Escape}')

    expect(askedFor('decide_agent')).toEqual([{ app: 'Codex', isAllowed: false }])
  })
})

describe('AI access', () => {
  it('should be turned on in the settings, which list the allowed apps', async () => {
    state = { ...state, isOn: false }
    render(<App />)
    await user.click(await button('Settings'))
    await user.click(screen.getByRole('menuitem', { name: 'AI access…' }))
    const dialog = within(screen.getByRole('dialog', { name: 'AI access' }))
    expect(dialog.queryByText('Allowed apps')).toBeNull()

    await user.click(dialog.getByRole('switch'))

    expect(askedFor('turn_agent_access')).toEqual([{ isOn: true }])
    await become({
      isOn: true,
      allowed: [
        {
          name: 'Claude Code',
          allowedAt: at(10, 28),
          covers: 3
        }
      ]
    })
    expect(dialog.queryByText('Claude Code')).toBeNull()
    await user.click(dialog.getByRole('button', { name: /^Allowed apps/ }))
    expect(dialog.getByText('Allowed today at 10:28')).toBeTruthy()
    await expectAccessible()
    await user.click(dialog.getByRole('button', { name: 'Remove Claude Code' }))
    expect(askedFor('forget_agent')).toEqual([{ app: 'Claude Code' }])
  })

  it('should list every project, and open or close one or all of a workspace', async () => {
    await openGoals()
    await user.click(await button('Settings'))
    await user.click(screen.getByRole('menuitem', { name: 'AI access…' }))
    const dialog = within(screen.getByRole('dialog', { name: 'AI access' }))
    const box = (name: string) => dialog.getByRole<HTMLInputElement>('checkbox', { name })
    await dialog.findByRole('checkbox', { name: 'Checkout speed' })
    expect(dialog.getByText('Open now')).toBeTruthy()
    expect(box('Checkout speed').checked).toBe(true)
    expect(box('Scratches, reminders, and the rest').checked).toBe(false)
    expect(box('Everything in Home').indeterminate).toBe(true)
    expect(box('What belongs to all of Acme').checked).toBe(true)

    await user.click(box('Everything in Home'))
    await waitFor(() => expect(box('Scratches, reminders, and the rest').checked).toBe(true))
    await user.click(box('Everything in Home'))
    await waitFor(() => expect(box('Checkout speed').checked).toBe(false))
    const all = [
      { workspaceId: workspace.id, projectId: null },
      { workspaceId: workspace.id, projectId: project.id }
    ]
    expect(askedFor('open_to_ai')).toEqual([
      { places: all, isOpen: true },
      { places: all, isOpen: false }
    ])

    await user.click(box('Projects you create later'))
    expect(askedFor('open_new_to_ai')).toEqual([{ isOpen: false }])
    await waitFor(() => expect(box('Projects you create later').checked).toBe(false))
  })

  it('should be closed for the project on screen in the panel, which says what that did to an app at work', async () => {
    await openGoals()
    await become({ agents: [claude] })
    await user.click(await button(/^AI apps/))
    const panel = within(screen.getByRole('region', { name: 'AI apps' }))
    expect(panel.getByText('Working')).toBeTruthy()

    await user.click(await panel.findByRole('switch', { name: 'AI can use Checkout speed' }))

    expect(askedFor('open_to_ai')).toEqual([
      { places: [{ workspaceId: workspace.id, projectId: project.id }], isOpen: false }
    ])
    expect(await panel.findByText('Can’t use Checkout speed')).toBeTruthy()
    expect(panel.queryByText('Working')).toBeNull()
    await expectAccessible()
    await user.click(panel.getByRole('button', { name: 'All projects…' }))
    expect(screen.getByRole('dialog', { name: 'AI access' })).toBeTruthy()
  })
})

describe('connecting an app', () => {
  it('should be offered at the icon from the start, and end once the app is there', async () => {
    state = { ...state, isOn: false }
    const execCommand = vi.fn(() => true)
    Object.assign(document, { execCommand })
    await openGoals()
    await user.click(await button('AI apps'))
    const inPanel = () => within(screen.getByRole('region', { name: 'AI apps' }))
    let panel = inPanel()
    expect(panel.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Claude Code',
      'Claude Desktop',
      'Codex',
      'Another app'
    ])
    await expectAccessible()

    await user.click(panel.getByRole('button', { name: 'Codex' }))
    panel = inPanel()
    await user.click(panel.getByRole('button', { name: 'Show command' }))
    expect(panel.getByText(/^codex mcp add strander/)).toBeTruthy()
    // It is the person who lets apps connect, and they are told before.
    expect(panel.getByText(/lets AI apps on this Mac connect/)).toBeTruthy()
    expect(askedFor('turn_agent_access')).toEqual([])
    await user.click(panel.getByRole('button', { name: 'Copy command' }))
    expect(askedFor('turn_agent_access')).toEqual([{ isOn: true }])
    await become({ isOn: true })
    expect(panel.getByRole('status').textContent).toBe('Waiting for Codex')
    await expectAccessible()

    await become({ agents: [{ ...claude, app: 'Codex' }] })
    panel = inPanel()
    expect(panel.getByRole('heading', { name: 'AI apps' })).toBeTruthy()
    expect(panel.getByRole('region', { name: 'Codex' })).toBeTruthy()
    await user.click(panel.getByRole('switch', { name: 'AI apps can connect' }))
    expect(askedFor('turn_agent_access').at(-1)).toEqual({ isOn: false })
    await user.click(panel.getByRole('button', { name: 'All projects…' }))
    expect(screen.getByRole('dialog', { name: 'AI access' })).toBeTruthy()
  })
})

describe('adding Strander to an app in a terminal', () => {
  it('should start with a press alone, name the app and not the command, and say when it is there', async () => {
    state = { ...state, isOn: false }
    await openGoals()
    await user.click(await button('AI apps'))
    const panel = () => within(screen.getByRole('region', { name: 'AI apps' }))
    await user.click(panel().getByRole('button', { name: 'Claude Code' }))
    expect(askedFor('open_terminal')).toEqual([])

    await user.click(panel().getByRole('button', { name: 'Add in terminal' }))

    await waitFor(() => expect(askedFor('open_terminal')).toHaveLength(1))
    expect(askedFor('open_terminal')[0]).toMatchObject({ start: { in: 'adding', app: 'claude' } })
    expect(askedFor('write_terminal')).toEqual([])
    expect(askedFor('turn_agent_access')).toEqual([{ isOn: true }])
    expect(screen.getByRole('button', { name: 'Add to Claude Code' })).toBeTruthy()
    expect(panel().getByRole('heading', { name: 'Add Strander to Claude Code' })).toBeTruthy()

    await act(async () => say('Added stdio MCP server strander to user config\r\n'))

    expect(await panel().findByRole('heading', { name: 'Added to Claude Code' })).toBeTruthy()
    expect(panel().queryByRole('button', { name: 'Add in terminal' })).toBeNull()
  })

  it('should only offer the command to an app that Strander does not know', async () => {
    await openGoals()
    await user.click(await button('AI apps'))
    const panel = within(screen.getByRole('region', { name: 'AI apps' }))
    await user.click(panel.getByRole('button', { name: 'Another app' }))

    const there = within(screen.getByRole('region', { name: 'AI apps' }))
    expect(there.getByText('/Applications/Strander.app/strander-mcp')).toBeTruthy()
    expect(there.queryByRole('button', { name: 'Add in terminal' })).toBeNull()
  })
})

describe('adding Strander to an app as an extension', () => {
  const openStep = async () => {
    state = { ...state, isOn: false }
    await openGoals()
    await user.click(await button('AI apps'))
    const panel = () => within(screen.getByRole('region', { name: 'AI apps' }))
    await user.click(panel().getByRole('button', { name: 'Claude Desktop' }))
    return panel
  }

  it('should hand it to the app with a press alone, and let apps connect with that', async () => {
    const panel = await openStep()
    expect(panel().getByText(/lets AI apps on this Mac connect/)).toBeTruthy()
    expect(askedFor('open_extension')).toEqual([])
    await expectAccessible()

    await user.click(panel().getByRole('button', { name: 'Open in Claude Desktop' }))

    await waitFor(() => expect(askedFor('turn_agent_access')).toEqual([{ isOn: true }]))
    expect(askedFor('open_extension')).toEqual([{}])
    await become({ isOn: true })
    expect(panel().getByRole('status').textContent).toBe('Waiting for Claude Desktop')
  })

  it('should let no app connect when the person saves no file', async () => {
    const panel = await openStep()

    await user.click(panel().getByRole('button', { name: 'save the file' }))

    await waitFor(() => expect(askedFor('save_extension')).toEqual([{}]))
    expect(askedFor('turn_agent_access')).toEqual([])
  })
})

describe('an app at work', () => {
  it('should show a dot at the icon, whose panel says what it does', async () => {
    await openGoals()
    expect(await button('AI apps')).toBeTruthy()

    await become({ agents: [claude] })
    await user.click(await button('AI apps, at work'))

    const card = within(screen.getByRole('region', { name: 'Claude Code' }))
    expect(card.getByRole('status').textContent).toBe('Working')
    expect(screen.queryByRole('region', { name: 'Details' })).toBeNull()
    expect(screen.getByRole('img', { name: 'Claude Code is here' })).toBeTruthy()
    await expectAccessible()
  })

  it('should count as quiet once nothing is heard of it', async () => {
    await openGoals()
    await become({ agents: [{ ...claude, at: at(10, 20) }] })
    await user.click(await button('AI apps'))

    const card = within(screen.getByRole('region', { name: 'Claude Code' }))
    expect(card.getByRole('status').textContent).toBe('Quiet since 10:20')
    expect(card.getByText('It did not say that it finished.')).toBeTruthy()
    expect(screen.queryByRole('img', { name: /is here/ })).toBeNull()
  })

  it('should be answered with a choice or in other words', async () => {
    await openGoals()
    const question = {
      ...{ id: 'q1', text: 'How often?', choices: ['Once', 'Twice'] }
    }
    await become({
      agents: [{ ...claude, status: { is: 'asking', question } }]
    })
    // Its name comes once. The number stays until the person answers.
    const label = screen.getByRole('button', { name: 'Claude Code asks you something' })
    expect(await button('AI apps, 1 waiting for you')).toBeTruthy()
    await user.click(label)
    await screen.findByRole('region', { name: 'Claude Code' })
    expect(screen.queryByText(/asks you something/)).toBeNull()
    await expectAccessible()

    await user.click(await button('Twice'))
    await become({
      agents: [
        {
          ...claude,
          status: { is: 'asking', question: { ...question, id: 'q2' } }
        }
      ]
    })
    await user.type(screen.getByRole('textbox', { name: 'Another answer' }), 'Never{Enter}')

    expect(askedFor('answer_agent')).toEqual([
      { questionId: 'q1', text: 'Twice' },
      { questionId: 'q2', text: 'Never' }
    ])
  })

  it('should show the answer of the person until it goes on', async () => {
    await openGoals()
    await become({ agents: [{ ...claude, answered: { question: 'How often?', answer: 'Twice' } }] })
    await user.click(await button('AI apps, at work'))

    const card = within(screen.getByRole('region', { name: 'Claude Code' }))
    expect(card.getByRole('status').textContent).toBe('Got your answer')
    expect(card.getByText('How often?')).toBeTruthy()
    expect(card.getByText('Twice')).toBeTruthy()
  })

  it('should show what it writes where it writes it, and what that changed', async () => {
    await openGoals()
    item = { ...item, details: after, revision: 2 }
    activity = [changed]
    await become({ agents: [claude], changes: 1 })

    expect(await screen.findByText('Keep it open.')).toBeTruthy()
    expect((await screen.findByText('Claude Code wrote here')).title).toBe('Claude Code, 10:33')
    expect(screen.getByText('Keep it open.').closest('[data-marked]')).toBeTruthy()
    expect(screen.getByText('Price the basket.').closest('[data-marked]')).toBeNull()

    await user.click(await button('Activity'))
    await user.click(await button(/^Show changes/))
    const rows = within(await screen.findByRole('region', { name: 'After' }))
    expect(screen.getByText('1 added')).toBeTruthy()
    expect(
      activityPanel()
        .getByRole('button', { name: /^Under 400 ms.*Changed it/ })
        .getAttribute('aria-current')
    ).toBe('true')
    expect(rows.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Price the basket.',
      'Keep it open.Added'
    ])
    await expectAccessible()

    await become({ agents: [{ ...claude, status: { is: 'finished' } }] })
    await user.click(await button('Close Under 400 ms, changes'))
    await screen.findByText('Keep it open.')
    expect(screen.queryByText('Claude Code wrote here')).toBeNull()
  })

  it('should have each of its changes taken back, and a creation after a question', async () => {
    activity = [changed, { ...changed, id: 6, did: { do: 'comment' } }, { ...changed, id: 5, undoneBy: 9 }]
    await openGoals()
    await user.click(await button('Activity'))
    await activityPanel().findByRole('button', { name: /Claude Code · Changed it/ })

    await user.click(activityPanel().getByRole('button', { name: /^Redo/ }))
    await user.click(activityPanel().getByRole('button', { name: /^Undo: Changed/ }))
    await user.click(activityPanel().getByRole('button', { name: /^Undo: Commented/ }))
    expect(askedFor('undo_change')).toHaveLength(2)
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete this comment?' })).getByRole('button', { name: 'Delete it' })
    )

    expect(askedFor('undo_change').map((args) => (args as { id: number }).id)).toEqual([9, 7, 6])
  })

  it('should be followed to a home page by what it did around the items', async () => {
    const other = {
      app: 'Claude Code',
      undoneBy: null,
      isKept: false,
      at: at(10, 33)
    }
    activity = [
      {
        ...{ ...other, id: 8, projectId: project.id },
        place: { in: 'folder', id: id('fd1'), title: 'Drafts' },
        did: { do: 'create' }
      },
      {
        ...{ ...other, id: 7, projectId: null },
        place: { in: 'workspace' },
        did: { do: 'sort' }
      },
      {
        ...{ ...other, id: 6, projectId: project.id, isKept: true },
        place: { in: 'folder', id: id('fd2'), title: 'Mine by now' },
        did: { do: 'create' }
      }
    ]
    await openGoals()
    await user.click(await button('Activity'))
    await user.click(await activityPanel().findByRole('button', { name: /^Undo: Created/ }))
    const dialog = within(screen.getByRole('dialog', { name: 'Delete “Drafts”?' }))
    expect(dialog.getByText(/What is in it stays/)).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(activityPanel().getByText('Mine by now')).toBeTruthy()
    expect(activityPanel().queryByRole('button', { name: /^Undo.*Mine by now/ })).toBeNull()

    await user.click(activityPanel().getByRole('button', { name: /^Drafts.*Created it/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout speed' })).toBeTruthy()
    await user.click(activityPanel().getByRole('button', { name: /^Home.*Sorted/ }))
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: 'Checkout speed' })).toBeNull())
  })

  it('should be told what the person has open, and only while apps can connect', async () => {
    state = { ...state, isOn: false }
    await openGoals()
    expect(askedFor('note_open')).toEqual([])

    await become({ isOn: true })

    await waitFor(() =>
      expect(askedFor('note_open').at(-1)).toEqual({
        ...{ workspaceId: workspace.id, projectId: project.id },
        ...{ recordId: place.id, codebaseId: null, file: null },
        pullRequest: null
      })
    )
    cleanup()
  })
})
