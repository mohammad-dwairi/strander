import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Commands } from '@ipc/commands'
import type { ProjectQuestion } from '@ipc/types/project-question'

const dates = { createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:00:00Z' }

const workspace = { id: 'w1', name: 'Acme', revision: 1, isPersonal: true, ...dates }

const project = {
  ...{ id: 'p1', workspaceId: workspace.id, revision: 1, colour: 'teal', ...dates },
  details: { name: 'Checkout', description: '' }
}

const question = (id: string, asked: string, more: Partial<ProjectQuestion> = {}): ProjectQuestion => ({
  id,
  revision: 1,
  details: { question: asked, context: '', labels: [], answers: [], waiting: [] },
  ...{ suggestion: null, decision: null, earlier: [], authorApp: null },
  ...dates,
  ...more
})

const says = (answer: string, why = '') => ({ answer, why })

const ticket = {
  ...{ id: 't7', number: 7, revision: 1, kind: 'task', title: 'Keep a price for less time' },
  ...{ parentId: null, columnId: 'to-do', sprintId: null, priority: 'medium', labels: [], points: null, due: null },
  ...{ colour: null, place: 'a', criteriaDone: 0, criteriaCount: 0, commentCount: 0, linkCount: 0, pullRequests: [] },
  ...dates
}

const tracker = {
  ...{ id: 'k1', revision: 1, key: 'PAY', details: { name: 'Payments', usesSprints: false }, ...dates },
  columns: [
    { id: 'to-do', name: 'To do', meaning: 'to-do' },
    { id: 'doing', name: 'Doing', meaning: 'doing' },
    { id: 'done', name: 'Done', meaning: 'done' }
  ]
}

/** What the core holds, and what reached it. */
let questions: ProjectQuestion[]

let calls: { command: string; args: unknown }[]

/** Does what the core does with a question. */
const change = (id: string, revision: number, how: (one: ProjectQuestion) => Partial<ProjectQuestion>) => {
  const before = questions.find((one) => one.id === id)!
  if (before.revision !== revision) {
    throw { kind: 'user', code: 'question.changed', message: '' }
  }
  const after = { ...before, ...how(before), revision: revision + 1 }
  questions = questions.map((one) => (one === before ? after : one))
  return after
}

const answer = (command: string, args: never): unknown => {
  const of = <Name extends keyof Commands>() => args as unknown as Commands[Name]['args']
  switch (command) {
    case 'list_questions':
      return questions
    case 'ask_question': {
      const { id, details } = of<'ask_question'>()
      questions = [...questions, { ...question(id, ''), details }]
      return questions.at(-1)
    }
    case 'change_question': {
      const { id, revision, details } = of<'change_question'>()
      return change(id, revision, () => ({ details }))
    }
    case 'decide_question': {
      const { id, revision, answer } = of<'decide_question'>()
      return change(id, revision, () => ({ decision: { says: answer, at: new Date().toISOString() } }))
    }
    case 'reopen_question': {
      const { id, revision } = of<'reopen_question'>()
      return change(id, revision, ({ decision, earlier }) => ({ decision: null, earlier: [decision!, ...earlier] }))
    }
    case 'delete_question':
      questions = questions.filter(({ id }) => id !== of<'delete_question'>().id)
      return null
    case 'list_workspaces':
      return [workspace]
    case 'list_projects':
      return [project]
    case 'list_trackers':
      return [{ tracker, open: 1, running: null, progress: { tickets: 1, underWay: 0, done: 0 } }]
    case 'read_board':
      return { tracker, sprints: [], tickets: [ticket] }
    case 'read_ticket':
      return { summary: ticket, description: '', criteria: [], comments: [], attachments: [], linked: [] }
    case 'create_ticket':
      return { summary: ticket, description: '', criteria: [], comments: [], attachments: [], linked: [] }
    case 'change_ticket':
      return { summary: ticket, description: '', criteria: [], comments: [], attachments: [], linked: [] }
    case 'read_last_saved':
      return { at: null }
    case 'watch_agents':
      return of<'watch_agents'>().version === 1
        ? new Promise(() => {})
        : { version: 1, changes: 0, isOn: true, allowed: [], waiting: [], agents: [], claims: [] }
    default:
      return command.startsWith('list_') ? [] : null
  }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('innerWidth', 1440)
  calls = []
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9), toFake: ['Date'] })
  questions = [
    question('q1', 'How long may a price stay the same?', {
      details: {
        question: 'How long may a price stay the same?',
        context: 'Shops change prices **by the hour** in the sale.',
        labels: ['prices', 'sale'],
        answers: [
          { answer: 'One hour', means: 'A wrong price is gone after an hour.' },
          { answer: 'A day', means: '' }
        ],
        waiting: ['t7']
      },
      suggestion: { says: says('One hour', 'The server has room.'), app: 'Claude Code' },
      authorApp: 'Claude Code'
    }),
    question('q2', 'Which shops go first?', {
      details: { question: 'Which shops go first?', context: '', labels: ['sale'], answers: [], waiting: [] }
    }),
    question('q3', 'Do customers wait for their receipt?', {
      details: { ...question('q3', 'Do customers wait for their receipt?').details, labels: ['receipts'] },
      decision: { says: says('No. It is mailed.'), at: '2026-12-02T08:00:00Z' }
    })
  ]
  mockIPC((command, payload) => {
    const { args } = (payload ?? {}) as { args: never }
    calls.push({ command, args })
    return answer(command, args)
  })
})

afterEach(() => void vi.useRealTimers())

const user = userEvent.setup()

const sent = (command: string) => calls.filter((call) => call.command === command).map(({ args }) => args)

const main = () => within(screen.getByRole('main'))

const panel = () => within(screen.getByRole('region', { name: 'Questions' }))

const openProject = async () => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /^Checkout/ }))
  await main().findByRole('list', { name: 'Open questions' })
}

const openPanel = async () => {
  await openProject()
  await user.click(screen.getByRole('button', { name: 'Questions' }))
  await screen.findByRole('region', { name: 'Questions' })
}

const open = async (name: RegExp) => {
  await openPanel()
  await user.click(panel().getByRole('button', { name }))
  await main().findByRole('heading', { level: 1, name })
}

const choose = async (name: string) => {
  await user.click(main().getByRole('button', { name: 'More' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

describe('the questions beside the page', () => {
  it('should have what is open, what waits for the person first, and what is decided folded below', async () => {
    await openPanel()

    const [first, second] = within(panel().getByRole('list', { name: 'Open questions' })).getAllByRole('button')
    expect(first.textContent).toContain('Claude Code suggests: One hour')
    expect(second.textContent).toContain('Which shops go first?')
    expect(panel().queryByText('No. It is mailed.')).toBe(null)

    await user.click(panel().getByRole('button', { name: 'Decided' }))
    expect(panel().getByText('No. It is mailed.')).toBeTruthy()
  })

  it('should show only what has the labels that are pressed', async () => {
    await openPanel()

    await user.click(panel().getByRole('button', { name: 'prices' }))

    expect(panel().queryByText('Which shops go first?')).toBe(null)
    // One that would leave nothing is not there to press.
    expect(panel().queryByRole('button', { name: 'receipts' })).toBe(null)
    await user.click(panel().getByRole('button', { name: 'All' }))
    expect(panel().getByText('Which shops go first?')).toBeTruthy()
  })

  it('should take turns with the other panels at the right, and stay when a question is opened', async () => {
    await open(/Which shops/)
    expect(
      panel()
        .getByRole('button', { name: /Which shops/ })
        .getAttribute('aria-current')
    ).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Activity' }))

    expect(screen.queryByRole('region', { name: 'Questions' })).toBe(null)
  })

  it('should ask a question with a label, and keep what is typed while the panel is away', async () => {
    await openPanel()
    await user.click(panel().getByRole('button', { name: 'Ask a question' }))
    await user.type(panel().getByRole('textbox', { name: 'Your question' }), 'Who may change prices?')
    await user.click(panel().getByRole('button', { name: 'Label' }))
    await user.type(await screen.findByRole('textbox', { name: 'Find or add a label' }), 'people{Enter}{Escape}')

    await user.click(screen.getByRole('button', { name: 'Activity' }))
    await user.click(screen.getByRole('button', { name: 'Questions' }))
    await user.click(panel().getByRole('button', { name: 'Ask' }))

    await waitFor(() => expect(panel().queryByRole('textbox', { name: 'Your question' })).toBe(null))
    expect(sent('ask_question')).toMatchObject([
      { projectId: 'p1', details: { question: 'Who may change prices?', labels: ['people'], answers: [] } }
    ])
    expect(panel().getByText('Who may change prices?')).toBeTruthy()
  })
})

describe('a question', () => {
  it('should be decided with one of its answers and why', async () => {
    await open(/How long/)
    expect(main().getByText('by the hour').tagName).toBe('STRONG')
    expect(main().getByRole<HTMLButtonElement>('button', { name: 'Decide' }).disabled).toBe(true)

    await user.click(main().getByRole('radio', { name: /A day/ }))
    await user.type(main().getByRole('textbox', { name: 'Why' }), 'It is enough.')
    await user.click(main().getByRole('button', { name: 'Decide' }))

    expect(await main().findByRole('region', { name: 'Decision' })).toBeTruthy()
    expect(sent('decide_question')).toMatchObject([
      { id: 'q1', revision: 1, answer: { answer: 'A day', why: 'It is enough.' } }
    ])
    expect(main().getByRole('heading', { name: 'The other answers' })).toBeTruthy()
  })

  it('should be decided with an answer of the person, also when none is offered', async () => {
    await open(/Which shops/)

    await user.type(main().getByRole('textbox', { name: 'Your answer' }), 'The ones in Amman')
    await user.click(main().getByRole('button', { name: 'Decide' }))

    await main().findByRole('region', { name: 'Decision' })
    expect(sent('decide_question')).toMatchObject([{ answer: { answer: 'The ones in Amman', why: '' } }])
  })

  it('should keep what is typed while the person looks something up', async () => {
    await open(/Which shops/)
    await user.type(main().getByRole('textbox', { name: 'Your answer' }), 'The ones in')

    await user.click(panel().getByRole('button', { name: /How long/ }))
    await user.click(panel().getByRole('button', { name: /Which shops/ }))

    expect(main().getByRole<HTMLInputElement>('textbox', { name: 'Your answer' }).value).toBe('The ones in')
  })

  it('should be opened again with what was decided before', async () => {
    await openPanel()
    await user.click(panel().getByRole('button', { name: 'Decided' }))
    await user.click(panel().getByRole('button', { name: /Do customers/ }))

    await user.click(await main().findByRole('button', { name: 'Reopen' }))

    expect(await main().findByRole('heading', { name: 'Decided before' })).toBeTruthy()
    expect(main().getByRole('button', { name: 'Decide' })).toBeTruthy()
  })

  it('should say why it was not decided when an app changed it meanwhile', async () => {
    await open(/How long/)
    questions = questions.map((one) => (one.id === 'q1' ? { ...one, revision: 5 } : one))

    await user.click(main().getByRole('radio', { name: /One hour/ }))
    await user.click(main().getByRole('button', { name: 'Decide' }))

    expect((await main().findByRole('alert')).textContent).toContain('changed after you opened it')
    await user.click(main().getByRole('button', { name: 'Decide' }))
    expect(await main().findByRole('region', { name: 'Decision' })).toBeTruthy()
  })

  it('should have its words, its answers and its labels changed', async () => {
    await open(/Which shops/)
    await choose('Edit…')
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit question' }))
    await user.click(dialog.getByRole('button', { name: 'Possible answer' }))
    await user.type(dialog.getByRole('textbox', { name: 'Answer 1' }), 'The small ones')
    await user.click(dialog.getByRole('button', { name: 'Save' }))

    expect(await main().findByRole('radio', { name: 'The small ones' })).toBeTruthy()
    await user.click(main().getByRole('button', { name: 'Label' }))
    await user.click(await screen.findByRole('checkbox', { name: 'prices' }))
    await waitFor(() =>
      expect(sent('change_question').at(-1)).toMatchObject({ revision: 2, details: { labels: ['sale', 'prices'] } })
    )
  })

  it('should be deleted after a question, with its tab', async () => {
    await open(/Which shops/)
    await choose('Delete…')
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete this question?' }))
    expect(dialog.getByText(/This can’t be undone\./)).toBeTruthy()

    await user.click(dialog.getByRole('button', { name: 'Delete question' }))

    await waitFor(() => expect(main().queryByRole('heading', { level: 1, name: /Which shops/ })).toBe(null))
    expect(panel().queryByText('Which shops go first?')).toBe(null)
  })

  it('should lead to the ticket that waits for it, which shows the question', async () => {
    await open(/How long/)

    await user.click(await main().findByRole('button', { name: /PAY-7.*Waits for the answer/ }))

    const waits = await main().findByRole('list', { name: 'Questions' })
    expect(waits.textContent).toContain('Waits for an answer')
    await user.click(within(waits).getByRole('button'))
    expect(await main().findByRole('heading', { level: 1, name: /How long/ })).toBeTruthy()
  })

  it('should become a ticket that says what was decided', async () => {
    await openPanel()
    await user.click(panel().getByRole('button', { name: 'Decided' }))
    await user.click(panel().getByRole('button', { name: /Do customers/ }))
    await user.click(await main().findByRole('button', { name: 'Create ticket' }))

    const dialog = within(await screen.findByRole('dialog', { name: 'New item' }))
    await user.type(dialog.getByRole('textbox', { name: 'Title' }), 'Mail it')
    await user.click(dialog.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(sent('change_ticket')).toHaveLength(1))
    expect(sent('change_ticket')).toMatchObject([
      { text: { description: '**Do customers wait for their receipt?**\n\nNo. It is mailed.' } }
    ])
  })
})

describe('all questions', () => {
  it('should be a page that is found from the home page of the project, by typing', async () => {
    await openProject()
    await user.click(main().getByRole('button', { name: 'All questions' }))
    await main().findByRole('heading', { level: 1, name: 'Questions' })
    expect(main().getByRole('list', { name: 'Decided questions' })).toBeTruthy()

    await user.type(main().getByRole('searchbox', { name: 'Find a question' }), 'mailed')

    expect(main().getByText('Do customers wait for their receipt?')).toBeTruthy()
    expect(main().getByText('No open question fits.')).toBeTruthy()
    await user.type(main().getByRole('searchbox', { name: 'Find a question' }), ' nowhere')
    expect(main().getByText('No question fits.')).toBeTruthy()
  })
})

it('should be usable with assistive technology', async () => {
  await open(/How long/)
  await user.click(panel().getByRole('button', { name: 'Ask a question' }))

  const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })

  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
})
