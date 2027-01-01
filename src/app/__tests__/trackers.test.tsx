import { mockIPC } from '@tauri-apps/api/mocks'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import type { Commands } from '@ipc/commands'
import type { Sprint } from '@ipc/types/sprint'
import type { Ticket } from '@ipc/types/ticket'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { Tracker } from '@ipc/types/tracker'
import { dayOf } from '@records/reminder/days'

const dates = {
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const workspaceId = '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1'

const projectId = '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01'

const document_ = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1',
  title: 'How cards are stored'
}

const listed = {
  ...document_,
  kind: 'document',
  folderId: null,
  place: 1,
  revision: 1,
  updatedAt: dates.updatedAt,
  linked: []
}

const columns: Tracker['columns'] = [
  { id: 'to-do', name: 'To do', meaning: 'to-do' },
  { id: 'doing', name: 'Doing', meaning: 'doing' },
  { id: 'done', name: 'Done', meaning: 'done' }
]

/** What the core holds, in its order, and the commands that reached it. */
let trackers: Tracker[]

let sprints: Sprint[]

let tickets: Ticket[]

let calls: { command: string; args: object }[]

let failures: Record<string, string>

const fail = (code: string) => {
  throw { kind: 'user', code, message: code }
}

const keyNames: Partial<Record<TicketProperty['name'], string>> = {
  column: 'columnId',
  epic: 'parentId',
  sprint: 'sprintId'
}

const chosen = (properties: readonly TicketProperty[]) =>
  Object.fromEntries(properties.map(({ name, value }) => [keyNames[name] ?? name, value])) as Partial<TicketSummary>

const inOrder = () =>
  tickets.forEach(({ summary }, at) => {
    summary.place = `i${String(at).padStart(3, '0')}`
  })

const put = (ticket: Ticket, beforeId?: string | null) => {
  const others = tickets.filter((other) => other !== ticket)
  const at = others.findIndex(({ summary }) => summary.id === beforeId)
  tickets = at < 0 ? [...others, ticket] : others.toSpliced(at, 0, ticket)
  inOrder()
}

const make = (
  id: string,
  start: { kind: TicketSummary['kind']; title: string; partOf: string | null },
  properties: readonly TicketProperty[] = []
) => {
  const number = Math.max(0, ...tickets.map(({ summary }) => summary.number)) + 1
  const ticket: Ticket = {
    summary: {
      id,
      number,
      revision: 1,
      kind: start.kind,
      title: start.title,
      parentId: start.partOf,
      columnId: 'to-do',
      sprintId: null,
      priority: 'medium',
      labels: [],
      points: null,
      due: null,
      colour: start.kind === 'epic' ? 'cyan' : null,
      place: '',
      criteriaDone: 0,
      criteriaCount: 0,
      commentCount: 0,
      linkCount: 0,
      pullRequests: [],
      ...dates,
      ...chosen(properties)
    },
    description: '',
    criteria: [],
    comments: [],
    attachments: [],
    linked: []
  }
  put(ticket)
  return ticket
}

const newTracker = (id: string, name: string, usesSprints: boolean) => ({
  id,
  revision: 1,
  key: 'PAY',
  details: { name, usesSprints },
  columns: columns.map((column) => ({ ...column })),
  ...dates
})

const planned = (id: string): Sprint => ({
  id,
  number: sprints.length + 1,
  revision: 1,
  details: { goal: '', days: null },
  state: 'planned',
  result: null
})

/** Does what the core does for the commands of trackers. */
const answer = (command: string, args: never): unknown => {
  const of = <Name extends keyof Commands>() => args as unknown as Commands[Name]['args']
  const find = (id: string) => tickets.find(({ summary }) => summary.id === id) ?? fail('ticket.not-found')
  const changed = (ticket: Ticket) => {
    ticket.summary.revision += 1
    ticket.summary.criteriaCount = ticket.criteria.length
    ticket.summary.linkCount = ticket.linked.length
    return structuredClone(ticket)
  }
  switch (command) {
    case 'list_trackers':
      return trackers.map((tracker) => ({
        tracker: structuredClone(tracker),
        open: tickets.filter(
          ({ summary }) => summary.columnId !== 'done' && !['epic', 'subtask'].includes(summary.kind)
        ).length,
        running: sprints.find(({ state }) => state === 'running') ?? null,
        progress: {
          tickets: tickets.length,
          underWay: 0,
          done: tickets.filter(({ summary }) => summary.columnId === 'done').length
        }
      }))
    case 'read_board':
      if (!trackers[0]) {
        return fail('tracker.not-found')
      }
      return structuredClone({
        tracker: trackers[0],
        sprints,
        tickets: tickets.map(({ summary }) => summary)
      })
    case 'create_tracker': {
      const { tracker, key, details } = of<'create_tracker'>()
      const created = {
        ...newTracker(tracker.id, details.name, details.usesSprints),
        key
      }
      trackers.push(created)
      if (details.usesSprints) {
        sprints.push(planned('s1'))
      }
      return structuredClone(created)
    }
    case 'change_tracker': {
      const { details } = of<'change_tracker'>()
      trackers[0] = {
        ...trackers[0],
        details,
        revision: trackers[0].revision + 1
      }
      return structuredClone(trackers[0])
    }
    case 'rename_column': {
      const { id, name } = of<'rename_column'>()
      trackers[0].columns.find((column) => column.id === id)!.name = name
      return structuredClone(trackers[0])
    }
    case 'delete_tracker':
      trackers = []
      tickets = []
      return null
    case 'create_sprint': {
      const sprint = planned(of<'create_sprint'>().id)
      sprints.push(sprint)
      return structuredClone(sprint)
    }
    case 'start_sprint': {
      const { id, details } = of<'start_sprint'>()
      const sprint = sprints.find((sprint) => sprint.id === id)!
      Object.assign(sprint, { state: 'running', details })
      return structuredClone(sprint)
    }
    case 'finish_sprint': {
      const { id, nextId } = of<'finish_sprint'>()
      const sprint = sprints.find((sprint) => sprint.id === id)!
      const mine = tickets.filter(({ summary }) => summary.sprintId === id)
      const left = mine.filter(({ summary }) => summary.columnId !== 'done')
      left.forEach(({ summary }) => (summary.sprintId = nextId))
      const done = mine.length - left.length
      Object.assign(sprint, {
        state: 'finished',
        result: { done, all: mine.length, pointsDone: 0, pointsAll: 0 }
      })
      return structuredClone(sprint)
    }
    case 'read_ticket':
      return structuredClone(find(of<'read_ticket'>().id))
    case 'create_ticket': {
      const { id, start, properties, spot } = of<'create_ticket'>()
      const ticket = make(id, start, properties)
      put(ticket, spot.beforeId)
      return structuredClone(ticket)
    }
    case 'arrange_ticket': {
      const { id, properties, spot } = of<'arrange_ticket'>()
      const ticket = find(id)
      Object.assign(ticket.summary, chosen(properties))
      if (spot) {
        put(ticket, spot.beforeId)
      }
      return changed(ticket)
    }
    case 'change_ticket': {
      const { id, text } = of<'change_ticket'>()
      const ticket = find(id)
      ticket.summary.title = text.title
      ticket.description = text.description
      return changed(ticket)
    }
    case 'delete_ticket': {
      const gone = of<'delete_ticket'>().id
      tickets = tickets.filter(({ summary }) => summary.id !== gone)
      return null
    }
    case 'add_criterion': {
      const { ticketId, id, text } = of<'add_criterion'>()
      const ticket = find(ticketId)
      ticket.criteria.push({ id, text, isDone: false })
      return changed(ticket)
    }
    case 'change_criterion': {
      const { ticketId, id, text, isDone } = of<'change_criterion'>()
      const ticket = find(ticketId)
      ticket.criteria = ticket.criteria.map((criterion) => (criterion.id === id ? { id, text, isDone } : criterion))
      return changed(ticket)
    }
    case 'add_comment': {
      const { ticketId, id, text } = of<'add_comment'>()
      const ticket = find(ticketId)
      const author = { authorId: 'me', authorApp: null }
      ticket.comments.push({ id, revision: 1, ...author, text, ...dates })
      return changed(ticket)
    }
    case 'attach_files': {
      const ticket = find(of<'attach_files'>().ticketId)
      const file = { authorId: 'me', createdAt: dates.createdAt }
      ticket.attachments.push(
        { ...file, id: 'f1', name: 'Offer.pdf', size: 82_400, canOpen: true },
        { ...file, id: 'f2', name: 'run.sh', size: 12, canOpen: false }
      )
      const error = { kind: 'user', code: 'attachment.too-large', message: '' }
      return {
        ticket: changed(ticket),
        refused: [{ name: 'film.mov', error }]
      }
    }
    case 'open_attachment':
      return null
    case 'save_attachment':
      return true
    case 'delete_attachment': {
      const { ticketId, id } = of<'delete_attachment'>()
      const ticket = find(ticketId)
      ticket.attachments = ticket.attachments.filter((one) => one.id !== id)
      return changed(ticket)
    }
    case 'link_ticket': {
      const { ticketId, itemId } = of<'link_ticket'>()
      const ticket = find(ticketId)
      ticket.linked = [itemId]
      return changed(ticket)
    }
    case 'list_linked_tickets':
      return tickets
        .filter(({ linked }) => linked.includes(of<'list_linked_tickets'>().itemId))
        .map(({ summary }) => ({
          trackerId: trackers[0].id,
          trackerKey: trackers[0].key,
          ticket: structuredClone(summary),
          column: columns[0]
        }))
    default:
      return undefined
  }
}

beforeEach(() => {
  localStorage.clear()
  trackers = []
  sprints = []
  tickets = []
  calls = []
  failures = {}
  mockIPC((command, payload) => {
    const { args } = payload as { args: never }
    if (failures[command]) {
      fail(failures[command])
    }
    switch (command) {
      case 'list_workspaces':
        return [
          {
            id: workspaceId,
            revision: 1,
            name: 'Personal',
            initials: null,
            isPersonal: true,
            ...dates
          }
        ]
      case 'list_projects':
        return [
          {
            id: projectId,
            workspaceId,
            revision: 1,
            colour: 'teal',
            details: { name: 'Checkout speed', description: '' },
            ...dates
          }
        ]
      case 'read_last_saved':
        return { at: null }
      case 'list_folders':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_linked_folders':
      case 'list_codebases':
        return []
      case 'list_items':
        return [listed]
      case 'list_recent_items':
        return [{ projectId, item: listed, app: null }]
      case 'read_item':
        return {
          id: document_.id,
          projectId,
          folderId: null,
          place: 1,
          revision: 1,
          details: {
            title: document_.title,
            content: { kind: 'document', text: '', screens: 'headings' }
          },
          ...dates
        }
    }
    calls.push({ command, args })
    return answer(command, args)
  })
})

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const user = userEvent.setup()

const button = (name: string | RegExp) => screen.getByRole('button', { name })

const press = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }))

const choose = async (name: string | RegExp) => user.click(await screen.findByRole('menuitem', { name }))

const region = (name: string) => within(screen.getByRole('region', { name }))

const tabs = () =>
  within(screen.getByRole('navigation', { name: 'Tabs' }))
    .getAllByRole('button')
    .map((tab) => tab.textContent)
    .filter(Boolean)

const last = (command: string) => calls.findLast((call) => call.command === command)?.args

const list = (name: string) =>
  within(screen.getByRole('list', { name }))
    .queryAllByRole('listitem')
    .map(({ textContent }) => textContent)

/** Opens the project, and its trackers when it has any. */
const open = async (space?: 'Trackers') => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout speed/ }))
  await screen.findByRole('heading', { name: 'Checkout speed', level: 1 })
  if (!space) {
    return
  }
  await user.click(screen.getByRole('button', { name: space }))
  if (trackers.length > 0) {
    await openTracker()
  }
}

/** Opens the tracker from the panel at the left. */
const openTracker = async () => user.click(await region('Trackers').findByRole('button', { name: /^Payments/ }))

/** A tracker with an epic and three items, one of them in it. */
const fill = (usesSprints: boolean) => {
  trackers = [newTracker('tracker', 'Payments', usesSprints)]
  if (usesSprints) {
    sprints = [planned('s1')]
  }
  const sprint: TicketProperty[] = usesSprints ? [{ name: 'sprint', value: 's1' }] : []
  make('epic', { kind: 'epic', title: 'Pay by card', partOf: null })
  make('code', { kind: 'task', title: 'Ask for the code', partOf: null }, [{ name: 'epic', value: 'epic' }, ...sprint])
  make('total', { kind: 'bug', title: 'The total is wrong', partOf: null }, [...sprint])
  make('receipt', { kind: 'story', title: 'Send a receipt', partOf: null })
}

const card = (name: string) => screen.getByRole('button', { name: new RegExp(name) })

/** Opens the epic from the panel at the left. */
const openEpic = async () => user.click(await region('Trackers').findByRole('button', { name: /Pay by card/ }))

/** The rules of axe that need no layout, on what is on screen. */
const expectNoViolations = async () => {
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } }
  })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
}

describe('a new tracker', () => {
  it('should be made with a key of its name, and take items one after another', async () => {
    await open('Trackers')
    await user.click(region('Trackers').getAllByRole('button', { name: 'New tracker' })[0])
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Payments')
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Key' }).value).toBe('PAY')
    await user.click(screen.getByRole('radio', { name: /Scrum/ }))
    await press('Create tracker')
    expect(last('create_tracker')).toMatchObject({
      key: 'PAY',
      details: { name: 'Payments', usesSprints: true }
    })

    // It opens in a tab, with the backlog first.
    await screen.findByRole('heading', { name: 'Payments', level: 1 })
    expect(tabs()).toEqual(['Overview', 'Payments'])
    const backlog = within(screen.getByRole('region', { name: 'Backlog' }))
    await user.click(backlog.getByRole('button', { name: 'Add an item' }))
    await user.keyboard('Ask for the code{Enter}Send a receipt{Enter}')
    await waitFor(() => expect(list('Backlog')).toHaveLength(2))
    expect(list('Backlog')[0]).toContain('PAY-1')
    expect(tickets.map(({ summary }) => summary.title)).toEqual(['Ask for the code', 'Send a receipt'])
  })

  it('should say in the dialog why it could not be made', async () => {
    failures.create_tracker = 'tracker.key-taken'
    await open('Trackers')
    await user.click(region('Trackers').getAllByRole('button', { name: 'New tracker' })[0])
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Payments')
    await press('Create tracker')
    expect(await screen.findByText(/has that key already/)).toBeTruthy()
  })
})

describe('the panel of the trackers', () => {
  it('should leave open what is open, and open a tracker in the same row of tabs', async () => {
    fill(false)
    await open()
    await within(await screen.findByRole('main'))
      .findByRole('button', { name: /How cards are stored/ })
      .then((item) => user.click(item))
    expect(tabs()).toEqual(['Overview', 'How cards are stored'])

    // Each icon at the left changes the panel alone.
    for (const panel of ['Trackers', 'Code', 'Contents', 'Trackers']) {
      await press(panel)
      expect(button(panel).getAttribute('aria-pressed')).toBe('true')
      expect(tabs()).toEqual(['Overview', 'How cards are stored'])
    }

    await openTracker()
    await screen.findByRole('heading', { name: 'Payments', level: 1 })
    expect(tabs()).toEqual(['Overview', 'How cards are stored', 'Payments'])
    await openEpic()
    await waitFor(() => expect(tabs()).toEqual(['Overview', 'How cards are stored', 'Payments', 'PAY-1 Pay by card']))
    await press('Contents')
    expect(button('Contents').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Pay by card', level: 1 })).toBeTruthy()

    // The icon of the panel that is there hides it.
    await press('Trackers')
    await press('Trackers')
    expect(screen.queryByRole('region', { name: 'Trackers' })).toBeNull()
    expect(tabs()).toEqual(['Overview', 'How cards are stored', 'Payments', 'PAY-1 Pay by card'])
  })

  it('should close every tab of a tracker that is deleted', async () => {
    fill(false)
    await open('Trackers')
    await openEpic()
    await user.click(within(screen.getByRole('navigation', { name: 'Tabs' })).getByRole('button', { name: 'Payments' }))
    const more = screen.getAllByRole('button', { name: 'More' })[0]
    await user.click(more)
    await choose('Delete tracker…')
    await press('Delete tracker')
    await screen.findByRole('heading', { name: 'Checkout speed', level: 1 })
    expect(tabs()).toEqual(['Overview'])
  })
})

describe('a tracker without an item', () => {
  it('should say how to begin, and have what looks for and parts items only with the first one', async () => {
    trackers = [newTracker('tracker', 'Payments', false)]
    await open('Trackers')
    await screen.findByText('Write down the first thing that has to be done.')
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Swimlanes/ })).toBeNull()

    await user.click(screen.getAllByRole('button', { name: 'Add an item' })[0])
    await user.type(screen.getByRole('textbox', { name: 'Add an item' }), 'Ask for the code{Enter}')

    expect(await screen.findByRole('searchbox')).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Swimlanes/ })).toBeTruthy()
    expect(screen.queryByText('Write down the first thing that has to be done.')).toBeNull()
  })

  it('should say what a sprint is until one is planned', async () => {
    trackers = [newTracker('tracker', 'Payments', true)]
    await open('Trackers')
    await screen.findByText('Everything that could be done waits here, the most important first.')

    await user.click(screen.getByRole('button', { name: 'Plan a sprint' }))

    expect(await screen.findByRole('list', { name: 'Sprint 1' })).toBeTruthy()
    expect(screen.queryByText('No sprint planned')).toBeNull()
  })
})

describe('a backlog', () => {
  it('should say of its sprints what they hold, also while something else is looked for', async () => {
    fill(true)
    await open('Trackers')
    const sprint = () => region('Sprint 1')
    await screen.findByRole('list', { name: 'Sprint 1' })

    await user.type(screen.getByRole('searchbox'), 'nowhere')

    expect(sprint().getByText('Nothing here has these words.')).toBeTruthy()
    expect(sprint().queryByText('Drag items here to plan this sprint.')).toBeNull()
    expect(sprint().getByRole('button', { name: 'Start sprint' })).toBeTruthy()
  })
})

describe('a board', () => {
  it('should part the work into lanes, and find in it', async () => {
    fill(false)
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    expect(list('To do')).toHaveLength(3)
    await expectNoViolations()

    await press(/^Swimlanes/)
    await choose('Epic')
    expect(region('Pay by card').getByText('0 of 1 done')).toBeTruthy()
    await user.click(region('No epic').getByRole('button', { name: 'Hide No epic' }))
    expect(screen.queryByText('The total is wrong')).toBeNull()
    await press('Show No epic')

    await user.type(screen.getByRole('searchbox'), 'total')
    expect(screen.queryByRole('region', { name: 'Pay by card' })).toBeNull()
    await user.type(screen.getByRole('searchbox'), 'ly else')
    expect(screen.getByText('Nothing here has these words.')).toBeTruthy()
  })

  it('should move a card with the keys and from its menu', async () => {
    fill(false)
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    card('Ask for the code').focus()
    await user.keyboard('{Alt>}{Meta>}{ArrowRight}{/Meta}{/Alt}')
    await waitFor(() => expect(list('Doing')).toHaveLength(1))
    expect(last('arrange_ticket')).toMatchObject({
      id: 'code',
      properties: [{ name: 'column', value: 'doing' }]
    })

    fireEvent.contextMenu(card('The total is wrong'))
    await user.click(screen.getByRole('menuitem', { name: 'Status' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Done' }))
    await waitFor(() => expect(list('Done')).toHaveLength(1))
  })

  it('should put a card back that the core refused, and say why', async () => {
    fill(false)
    failures.arrange_ticket = 'ticket.not-found'
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    card('Ask for the code').focus()
    await user.keyboard('{Alt>}{Meta>}{ArrowRight}{/Meta}{/Alt}')
    expect(await screen.findByText(/This item does not exist any more/)).toBeTruthy()
    await waitFor(() => expect(list('To do')).toHaveLength(3))
  })
})

describe('sprints', () => {
  it('should be started and finished, and give back what is left', async () => {
    fill(true)
    await open('Trackers')
    await press('Start sprint')
    await user.type(screen.getByRole('textbox', { name: /Goal/ }), 'Pay without a card')
    await press('Start sprint')
    // Its board is shown, with its own items alone.
    await screen.findByText('Pay without a card')
    expect(list('To do')).toHaveLength(2)

    await press('Finish sprint')
    expect(screen.getByText(/0 of 2 items are done/)).toBeTruthy()
    await press('Finish sprint')
    await screen.findByRole('region', { name: 'Finished sprints' })
    expect(list('Backlog')).toHaveLength(3)
    await expectNoViolations()
  })

  it('should be turned off without losing anything', async () => {
    fill(true)
    await open('Trackers')
    await screen.findByRole('list', { name: 'Sprint 1' })
    await user.click(
      within(screen.getByRole('heading', { name: 'Payments', level: 1 }).parentElement!).getByRole('button', {
        name: 'More'
      })
    )
    await choose('Use sprints')
    await screen.findByRole('list', { name: 'To do' })
    expect(list('To do')).toHaveLength(3)
  })
})

describe('an item of a tracker', () => {
  it('should be written beside the board, with what makes it done and what was said', async () => {
    fill(false)
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    await user.click(card('Ask for the code'))
    const beside = region('PAY-2')
    const title = await beside.findByRole('textbox', { name: 'Title' })
    await user.type(title, ' again')

    await user.click(beside.getByRole('button', { name: 'Add a criterion' }))
    await user.keyboard('The code is asked for once{Enter}')
    await user.click(
      await beside.findByRole('checkbox', {
        name: 'The code is asked for once'
      })
    )
    expect(await beside.findByText('1 of 1')).toBeTruthy()

    await user.type(beside.getByRole('textbox', { name: 'Write a comment' }), 'The bank says **no**')
    await user.click(beside.getByRole('button', { name: 'Comment' }))
    expect((await beside.findByText('no')).tagName).toBe('STRONG')
    beside.getByText('You')

    await user.click(beside.getByRole('button', { name: 'Priority' }))
    await choose('Urgent')
    await waitFor(() =>
      expect(last('arrange_ticket')).toMatchObject({
        properties: [{ name: 'priority', value: 'urgent' }]
      })
    )
    await waitFor(() => expect(tickets[1].summary.title).toBe('Ask for the code again'))
    await expectNoViolations()
  })

  it('should have files, which are opened, saved and deleted', async () => {
    fill(true)
    await open('Trackers')
    await user.click(await screen.findByRole('button', { name: /PAY-2/ }))
    const beside = region('PAY-2')
    await user.click(await beside.findByRole('button', { name: 'Attach files' }))

    // Each click does the most that Strander allows for the kind of the file.
    await user.click(await beside.findByRole('button', { name: 'Open Offer.pdf' }))
    expect(beside.getByText('82 kB')).toBeTruthy()
    expect(last('open_attachment')).toMatchObject({ id: 'f1' })
    await user.click(beside.getByRole('button', { name: 'Save a copy of run.sh' }))
    expect(last('save_attachment')).toMatchObject({ id: 'f2' })
    await expectNoViolations()

    const files = within(beside.getByRole('region', { name: 'Attachments' }))
    await user.click(files.getAllByRole('button', { name: 'More' })[1])
    expect(screen.queryByRole('menuitem', { name: 'Open' })).toBeNull()
    await choose('Delete…')
    await user.click(await screen.findByRole('button', { name: 'Delete file' }))
    await waitFor(() => expect(beside.queryByRole('button', { name: /run.sh/ })).toBeNull())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should say which file could not be attached', async () => {
    fill(true)
    await open('Trackers')
    await user.click(await screen.findByRole('button', { name: /PAY-2/ }))
    const beside = region('PAY-2')

    await user.click(await beside.findByRole('button', { name: 'Attach files' }))

    expect((await beside.findByRole('alert')).textContent).toBe(
      '“film.mov” was not attached. A file can have 100 MB at most.'
    )
  })

  it('should have subtasks, points, labels and a day', async () => {
    fill(true)
    await open('Trackers')
    await user.click(await screen.findByText('Ask for the code'))
    const beside = region('PAY-2')
    await user.click(beside.getByRole('button', { name: 'Add a subtask' }))
    await user.keyboard('Draw the field{Enter}')
    await user.click(await beside.findByRole('checkbox', { name: 'Draw the field' }))
    expect(await beside.findByText('1 of 1 done')).toBeTruthy()
    expect(tickets.at(-1)!.summary).toMatchObject({
      kind: 'subtask',
      parentId: 'code',
      columnId: 'done'
    })

    const ticket = () => tickets.find(({ summary }) => summary.id === 'code')!.summary
    await user.click(beside.getByRole('button', { name: 'Points' }))
    await choose('5')
    await waitFor(() => expect(ticket().points).toBe(5))

    await user.click(beside.getByRole('button', { name: 'Labels' }))
    await user.type(screen.getByRole('textbox', { name: 'Find or add a label' }), 'bank{Enter}')
    await waitFor(() => expect(ticket().labels).toEqual(['bank']))
    await user.keyboard('{Escape}')

    await user.click(beside.getByRole('button', { name: /^Due/ }))
    await choose(/^Tomorrow/)
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    await waitFor(() => expect(ticket().due).toBe(dayOf(tomorrow)))
  })

  it('should lead to a document that it is linked to, which leads back', async () => {
    fill(false)
    tickets[1].linked = [document_.id]
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    await user.click(card('Ask for the code'))
    await user.click(
      await region('PAY-2').findByRole('button', {
        name: document_.title
      })
    )
    expect(tabs()).toEqual(['Overview', 'Payments', document_.title])
    await press('Details')
    await user.click(within(await screen.findByRole('list', { name: 'Items that link here' })).getByRole('button'))
    expect(await screen.findByRole('heading', { name: 'Ask for the code' })).toBeTruthy()
    expect(tabs()).toEqual(['Overview', 'Payments', document_.title, 'PAY-2 Ask for the code'])
  })

  it('should be deleted after a question, and its tab with it', async () => {
    fill(false)
    await open('Trackers')
    await screen.findByRole('list', { name: 'To do' })
    await user.click(card('Ask for the code'))
    await press('Open in a tab')
    const page = within(screen.getByRole('main'))
    await user.click(page.getAllByRole('button', { name: 'More' })[0])
    await choose('Delete…')
    expect(screen.getByText(/This can’t be undone/)).toBeTruthy()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /^Delete/
      })
    )
    await waitFor(() => expect(tabs()).toEqual(['Overview', 'Payments']))
    expect(tickets).toHaveLength(3)
  })
})
