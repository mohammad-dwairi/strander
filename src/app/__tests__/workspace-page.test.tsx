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
    ...{ projects: [], sprints: [], late: [] }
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
          ...{ version: 1, changes: 0, isOn: true, helper: { path: '/x', isThere: true } },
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

const toggle = async (name: string) => {
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('menuitem', { name }))
}

it('should show the projects as cards, each with what it is about and how far it is', async () => {
  projects = [...projects, ...[3, 4, 5, 6, 7].map((at) => projectOf(at, `Project ${at}`))]
  pulse.projects = [{ projectId: projects[0].id, tickets: 8, done: 5 }]
  pulse.sprints = [
    {
      ...{ projectId: projects[0].id, trackerId: id('b1'), number: 4, tickets: 4 },
      ...{ days: { first: '2027-01-04', last: '2027-01-15' }, finished: [{ at: null }] }
    }
  ]
  await show()
  const cards = within(await main().findByRole('listbox', { name: 'Projects' })).getAllByRole('option')

  expect(cards).toHaveLength(6)
  await waitFor(() => expect(cards[0].textContent).toMatch(/Pay within 400 ms\.Sprint 4, .*5 of 8 tickets done/))
  await user.click(main().getByRole('button', { name: 'All 7 projects' }))

  await screen.findByRole('heading', { level: 1, name: 'Projects' })
})

it('should ask for thirteen weeks from a Monday, and draw what was done and finished', async () => {
  pulse.days[DAYS - 1] = { changes: { person: 6, apps: 3 }, finished: { person: 1, apps: 2 } }
  await show()
  await waitFor(() => expect(part('Activity by day')).not.toBeNull())

  expect(askedFor[0].days).toHaveLength(DAYS)
  expect(askedFor[0].days[0]).toBe(new Date(2026, 9, 19).toISOString())
  expect(within(part('Activity by day')!).getByText('9 changes, 3 by AI apps in 13 weeks')).toBeTruthy()
  expect(main().getByTitle('13 Jan: 9 changes, 3 by AI apps').dataset.step).toBe('4')
  expect(main().getByRole('img', { name: '3 tickets finished in eight weeks, 1 by you and 2 by AI apps' })).toBeTruthy()
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
})

it('should show what was done on a day beside the page, with the keys too, and lead back to everything', async () => {
  pulse.days = pulse.days.map((day, at) =>
    [DAYS - 8, DAYS - 1].includes(at) ? { ...day, changes: { person: 3, apps: 1 } } : day
  )
  ofDay = [
    {
      ...{ id: 4, app: null, projectId: projects[0].id, did: { do: 'create' }, undoneBy: null, isKept: false },
      place: { in: 'item', id: id('f1'), kind: 'plan', title: 'Under 400 ms' },
      at: new Date(2027, 0, 6, 11).toISOString()
    }
  ]
  await show()
  const panel = () => within(screen.getByRole('region', { name: 'Activity' }))
  const day = await main().findByRole('option', { name: '6 Jan: 4 changes, 1 by AI apps' })
  const empty = main().getByRole('option', { name: '7 Jan: 0 changes' })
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
    ...{ id: id(last), app: 'Claude Code', at: NOW.toISOString(), summary: null, isHere: true },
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
      expect.stringMatching(/PAY-4 Paid twice.*Is due today/)
    ])
  )
  await user.click(needs()[1])

  await screen.findByRole('navigation', { name: 'Tabs' })
})

it('should hide a part from the menu of the gear, for this workspace alone, until it is shown again', async () => {
  await show()
  await main().findByRole('listbox', { name: 'Projects' })

  await toggle('Projects')

  expect(main().queryByRole('listbox', { name: 'Projects' })).toBeNull()
  expect(JSON.parse(localStorage.getItem('hidden-parts')!)).toEqual({ [acme.id]: ['projects'] })

  await toggle('Projects')

  expect(main().getByRole('listbox', { name: 'Projects' })).toBeTruthy()
  expect(localStorage.getItem('hidden-parts')).toBe('{}')
})

it('should show everything when what was kept of the hidden parts is no good', async () => {
  localStorage.setItem('hidden-parts', '{"x"')
  await show()

  expect(await main().findByRole('listbox', { name: 'Projects' })).toBeTruthy()
})
