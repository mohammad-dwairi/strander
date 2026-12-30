import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { App } from '@app/start'
import type { Activity } from '@ipc/types/activity'
import type { ActivityDuring } from '@ipc/types/activity-during'
import type { Agent } from '@ipc/types/agent'
import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import type { PulseOf } from '@ipc/types/pulse-of'
import type { RecentItem } from '@ipc/types/recent-item'
import type { Workspace } from '@ipc/types/workspace'

/** A Wednesday. */
const NOW = new Date(2027, 0, 13, 9, 30)

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-${last.padStart(12, '0')}`

const dates = { createdAt: '2026-12-22T08:00:00Z', updatedAt: '2026-12-22T08:00:00Z' }

const home: Workspace = { id: id('e1'), name: 'Home', isPersonal: true, revision: 1, ...dates }

const acme: Workspace = { ...home, id: id('e2'), name: 'Acme', isPersonal: false }

const projectOf = (at: number, name: string, description = ''): Project => ({
  ...{ id: id(`a${at}`), workspaceId: acme.id, revision: 1, colour: 'teal' },
  ...{ details: { name, description }, ...dates }
})

const nothing = { person: 0, apps: 0 }

/** The days that the page asks for: twelve weeks, and this one until today. */
const DAYS = 87

let projects: Project[]

let recents: RecentItem[]

let pulse: Pulse

let agents: Agent[]

let askedFor: PulseOf[]

/** What was done on the day that is asked for. */
let ofDay: Activity[]

let askedDays: ActivityDuring[]

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  localStorage.clear()
  localStorage.setItem('last-workspace', acme.id)
  vi.stubGlobal('innerWidth', 1440)
  history.replaceState(null, '', '/?window=main&again=yes')
  projects = [projectOf(1, 'Checkout speed', 'Pay within 400 ms.'), projectOf(2, 'Mobile app')]
  recents = []
  agents = []
  askedFor = []
  ofDay = []
  askedDays = []
  pulse = {
    days: Array.from({ length: DAYS }, () => ({ changes: nothing, finished: nothing })),
    ...{ projects: [], sprints: [], late: [], lateCount: 0, places: [], lastFinished: [] }
  }
  let isWatched = false
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [home, acme]
      case 'list_projects':
        return projects
      case 'list_recent_items':
        return recents
      case 'read_pulse':
        askedFor.push(args as PulseOf)
        return pulse
      case 'list_activity_during':
        askedDays.push(args as ActivityDuring)
        return ofDay
      case 'watch_agents':
        if (isWatched) {
          return new Promise(() => {})
        }
        isWatched = true
        return {
          ...{ version: 1, changes: 0, isOn: true, commands: { claude: '', codex: '', other: '' } },
          ...{ allowed: [], waiting: [], agents, claims: [] }
        }
      case 'watch_window':
      case 'read_notifications':
      case 'read_terminal':
        return new Promise(() => {})
      case 'read_last_saved':
        return { at: null }
      default:
        return []
    }
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  history.replaceState(null, '', '/')
})

const user = userEvent.setup()

const main = () => within(screen.getByRole('main'))

const show = async () => {
  render(<App />)
  await screen.findByRole('heading', { level: 1, name: 'Acme' })
}

const part = (name: string) => main().queryByRole('region', { name })

/** The parts of the page and their sizes, in their order. */
const parts = () =>
  [...document.querySelectorAll<HTMLElement>('main [data-part]')].map(
    ({ dataset: { part, size } }) => `${part} ${size}`
  )

const arrange = async () => {
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('menuitem', { name: 'Arrange this page…' }))
}

const bar = () => within(main().getByRole('group', { name: 'Arrange this page' }))

const press = (name: string) => user.click(main().getByRole('button', { name }))

const expectAccessible = async () => {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
}

it('should show the projects as cards, each with what it is about and how far it is', async () => {
  projects = [...projects, ...[3, 4, 5, 6, 7].map((at) => projectOf(at, `Project ${at}`))]
  pulse.projects = [
    { projectId: projects[0].id, tickets: 8, done: 5 },
    { projectId: projects[1].id, tickets: 14, done: 11 }
  ]
  pulse.sprints = [
    {
      ...{ projectId: projects[0].id, trackerId: id('b1'), number: 4, tickets: 4 },
      ...{ days: { first: '2027-01-04', last: '2027-01-15' }, finished: [{ at: null }], underWay: [] }
    }
  ]
  await show()
  const cards = within(await main().findByRole('listbox', { name: 'Projects' })).getAllByRole('option')

  expect(cards).toHaveLength(5)
  await waitFor(() => expect(cards[0].textContent).toMatch(/Pay within 400 ms\.Sprint 4, .*1 of 4 done/))
  // Without a sprint that runs, it is all of the project that is counted.
  expect(cards[1].textContent).toMatch(/11 of 14 done$/)
  await user.click(main().getByRole('button', { name: 'All 7 projects' }))

  await screen.findByRole('heading', { level: 1, name: 'Projects' })
})

it('should ask for thirteen weeks from a Monday, and draw what was done and finished', async () => {
  pulse.days[DAYS - 1] = { changes: { person: 6, apps: 3 }, finished: { person: 1, apps: 2 } }
  await show()
  await waitFor(() => expect(part('Activity by day')).not.toBeNull())

  expect(askedFor[0].days).toHaveLength(DAYS)
  expect(askedFor[0].days[0]).toBe(new Date(2026, 9, 19).toISOString())
  expect(within(part('Activity by day')!).getByText('9 changes, all of today')).toBeTruthy()
  expect(
    main().getByRole('option', { name: 'Wed 13 January: 9 changes, 6 by you and 3 by AI apps' }).querySelector('i')
      ?.dataset.step
  ).toBe('4')
  expect(main().getByRole('img', { name: /^3 tickets finished in 13 weeks/ })).toBeTruthy()
  await expectAccessible()
})

it('should show what was done on a day beside the page, with the keys too, and lead back to everything', async () => {
  pulse.days = pulse.days.map((day, at) =>
    [DAYS - 8, DAYS - 1].includes(at) ? { ...day, changes: { person: 3, apps: 1 } } : day
  )
  ofDay = [
    {
      ...{ id: 4, app: null, projectId: projects[0].id, did: { do: 'create' }, undoneBy: null, isKept: false },
      place: { in: 'item', id: id('f1'), kind: 'document', title: 'Under 400 ms' },
      at: new Date(2027, 0, 6, 11).toISOString()
    }
  ]
  await show()
  const panel = () => within(screen.getByRole('region', { name: 'Activity' }))
  const day = await main().findByRole('option', { name: 'Wed 6 January: 4 changes, 3 by you and 1 by AI apps' })
  const empty = main().getByRole('option', { name: 'Thu 7 January: 0 changes' })
  expect(empty.getAttribute('aria-disabled')).toBe('true')

  await user.click(day)

  expect(await panel().findByText('Under 400 ms')).toBeTruthy()
  expect(panel().getByRole('status').textContent).toBe('Only 6 January')
  expect(askedDays.at(-1)!.during).toEqual({
    from: new Date(2027, 0, 6).toISOString(),
    until: new Date(2027, 0, 7).toISOString()
  })
  expect(day.getAttribute('aria-selected')).toBe('true')

  await user.click(panel().getByRole('button', { name: 'Show all' }))

  expect(panel().queryByText('Under 400 ms')).toBeNull()
  expect(day.getAttribute('aria-selected')).toBe('false')

  await user.click(day)
  await user.click(panel().getByRole('button', { name: 'Hide activity' }))

  expect(day.getAttribute('aria-selected')).toBe('false')
})

it('should draw no part that has nothing to say', async () => {
  await show()
  await main().findByRole('listbox', { name: 'Projects' })
  await waitFor(() => expect(askedFor).not.toHaveLength(0))

  for (const name of ['Activity by day', 'Tickets finished']) {
    expect(part(name)).toBeNull()
  }
  expect(main().queryByRole('list', { name: 'Needs you' })).toBeNull()
})

it('should lead to what waits for the person: a question of an app here, and a late ticket', async () => {
  const asks = (last: string, workspaceId: string, text: string): Agent => ({
    ...{ id: id(last), app: 'Claude Code', at: NOW.toISOString(), summary: null, answered: null, isHere: true },
    status: { is: 'asking', question: { id: 'q', text, choices: [] } },
    about: { workspaceId, projectId: null, place: { in: 'workspace' } }
  })
  agents = [asks('c1', acme.id, 'How often to try again?'), asks('c2', home.id, 'What to buy?')]
  const late = { projectId: projects[0].id, trackerId: id('b1'), kind: 'bug' as const, title: 'Paid twice' }
  pulse.late = [
    { ...late, id: id('d1'), name: 'PAY-3', due: '2027-01-12' },
    { ...late, id: id('d2'), name: 'PAY-4', due: '2027-01-13' }
  ]
  await show()
  const needs = () => within(main().getByRole('list', { name: 'Needs you' })).getAllByRole('button')

  await waitFor(() =>
    expect(needs().map(({ textContent }) => textContent)).toEqual([
      expect.stringContaining('How often to try again?'),
      expect.stringMatching(/PAY-3 Paid twice.*Was due yesterday/),
      expect.stringMatching(/PAY-4 Paid twice.*Due today/)
    ])
  )
  await user.click(needs()[1])

  await screen.findByRole('navigation', { name: 'Tabs' })
})

const START = [
  ...['projects large', 'needs medium', 'continue small', 'finished medium'],
  ...['sprints small', 'activity small', 'pins medium']
]

it('should be arranged from the menu of the gear, and keep that for this workspace alone', async () => {
  await show()
  await arrange()

  expect(parts()).toEqual(START)
  // Nothing of a part can be pressed meanwhile, and one that is empty says so.
  expect(within(part('Projects')!).getByRole('listbox', { hidden: true }).closest('[inert]')).toBeTruthy()
  expect(within(part('Pinned')!).getByText('What you pin with the right button on an item.')).toBeTruthy()
  await expectAccessible()

  const sizes = within(main().getByRole('radiogroup', { name: 'Size of Projects' }))
  await user.click(sizes.getByRole('radio', { name: 'Small' }))
  await press('Take Continue off this page')
  screen.getByRole('button', { name: 'Move Projects with the arrow keys' }).focus()
  await user.keyboard('{ArrowRight}')

  expect(parts().slice(0, 3)).toEqual(['needs medium', 'projects small', 'finished medium'])
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Move Projects with the arrow keys')
  expect(screen.getByText('Projects is 2 of 6')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem('hidden-parts')!)).toEqual({ [acme.id]: ['continue'] })
  expect(localStorage.getItem('page-parts')).toMatch(new RegExp(`^{"${acme.id}":[^{}]*}$`))

  await user.click(bar().getByRole('button', { name: 'Done' }))

  expect(main().queryByRole('group', { name: 'Arrange this page' })).toBeNull()
  expect(parts()).toEqual(['projects small'])
})

it('should get a part back from the bar, small and at the end, or be as it was at the start', async () => {
  await show()
  await arrange()
  await press('Take Projects off this page')
  expect(bar().getByText('Not on this page')).toBeTruthy()

  await press('Put Projects back on this page')

  expect(parts()).toEqual([...START.slice(1), 'projects small'])
  expect(localStorage.getItem('hidden-parts')).toBe('{}')

  await user.click(bar().getByRole('button', { name: 'Reset' }))

  expect(parts()).toEqual(START)
})

it.each(['small', 'medium', 'large'] as const)('should be there for everyone when each part is %s', async (size) => {
  const ticket = (last: string, name: string, title: string) => ({
    ...{ projectId: projects[0].id, trackerId: id('b1'), id: id(last), kind: 'task' as const, name, title }
  })
  pulse = {
    days: pulse.days.map(() => ({ changes: { person: 2, apps: 1 }, finished: { person: 1, apps: 0 } })),
    projects: [{ projectId: projects[0].id, tickets: 8, done: 5 }],
    sprints: [
      {
        ...{ projectId: projects[0].id, trackerId: id('b1'), number: 4, tickets: 4 },
        ...{ days: { first: '2027-01-04', last: '2027-01-15' }, finished: [{ at: '2027-01-05T10:00:00Z' }] },
        underWay: [ticket('d1', 'PAY-1', 'Split a payment')]
      }
    ],
    ...{ late: [{ ...ticket('d2', 'PAY-2', 'Paid twice'), due: '2027-01-12' }], lateCount: 1 },
    places: [
      { projectId: projects[0].id, changes: 200, at: NOW.toISOString() },
      { projectId: null, changes: 61, at: NOW.toISOString() }
    ],
    lastFinished: [{ ...ticket('d3', 'PAY-3', 'Price it once'), at: NOW.toISOString(), app: 'Claude Code' }]
  }
  localStorage.setItem('page-parts', JSON.stringify({ [acme.id]: START.map((one) => [one.split(' ')[0], size]) }))
  await show()
  await waitFor(() => expect(parts()).toHaveLength(5))

  await expectAccessible()
  const isThere = (words: string) => main().queryByText(words) !== null
  // Each size has something that the smaller ones have not.
  expect(isThere('By you')).toBe(size !== 'small')
  for (const words of ['Waiting for your answer', 'Where', 'Finished last', 'Under way']) {
    expect(isThere(words), words).toBe(size === 'large')
  }
})

it('should leave off what a person hid in 0.1.0, and offer it in the bar', async () => {
  localStorage.setItem('hidden-parts', JSON.stringify({ [acme.id]: ['activity', 'pins'] }))
  await show()
  await arrange()

  expect(parts()).toEqual(START.filter((one) => !/^(activity|pins)/.test(one)))
  expect(bar().getByRole('button', { name: 'Put Activity back on this page' })).toBeTruthy()
  expect(bar().getByRole('button', { name: 'Put Pinned back on this page' })).toBeTruthy()
})

it('should give a part its size with the right button', async () => {
  await show()
  await main().findByRole('listbox', { name: 'Projects' })
  const open = () => user.pointer({ keys: '[MouseRight]', target: part('Projects')! })
  await open()
  const menu = within(await screen.findByRole('menu'))
  expect(menu.getAllByRole('menuitem').map(({ textContent }) => textContent)).toEqual([
    ...['Small', 'Medium', 'Large', 'Take off this page', 'Arrange this page…']
  ])
  await user.click(menu.getByRole('menuitem', { name: 'Medium' }))
  expect(parts()).toEqual(['projects medium'])

  await open()
  await user.click(await screen.findByRole('menuitem', { name: 'Take off this page' }))

  expect(parts()).toEqual([])
})

it('should show everything when what was kept of the hidden parts is no good', async () => {
  localStorage.setItem('hidden-parts', '{"x"')
  await show()

  expect(await main().findByRole('listbox', { name: 'Projects' })).toBeTruthy()
})

it('should offer what to begin with while nothing is in the workspace, and say what comes there by itself', async () => {
  projects = []
  await show()
  const start = (name: RegExp) => main().findByRole('button', { name })
  await start(/^Create the first project/)
  expect(main().getByRole('heading', { name: 'What comes here by itself' })).toBeTruthy()
  expect(parts()).toEqual([])
  await expectAccessible()

  await user.click(await start(/^Write something for all of Acme/))
  expect(screen.getByRole('dialog', { name: 'New document' })).toBeTruthy()
  await user.keyboard('{Escape}')
  await user.click(await start(/^Announce something/))

  expect(screen.getByRole('dialog', { name: 'New announcement' })).toBeTruthy()
})
