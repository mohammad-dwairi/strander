import { mockIPC } from '@tauri-apps/api/mocks'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type * as StatusBarModule from '@app/status-bar/status-bar'
import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemDeletion } from '@ipc/types/item-deletion'
import type { ItemDetails } from '@ipc/types/item-details'
import type { ItemLink } from '@ipc/types/item-link'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { NewItem } from '@ipc/types/new-item'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'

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

const dates = {
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z'
}

const acme: Workspace = {
  id: '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1',
  revision: 1,
  name: 'Personal',
  isPersonal: true,
  ...dates
}

const STUDIO = '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea9'

const project = (last: number, name: string): Project => ({
  id: `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e0${last}`,
  workspaceId: acme.id,
  revision: 1,
  colour: 'teal',
  details: { name, description: '' },
  ...dates
})

const checkout = project(1, 'Checkout speed')

const teach = project(2, 'Teach consensus')

const item = (last: number, details: ItemDetails): Item => ({
  id: `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb${last}`,
  projectId: checkout.id,
  folderId: null,
  place: last,
  revision: 1,
  details,
  format:
    details.content.kind !== 'plan'
      ? [{ section: 'text', state: 'written' }]
      : [
          { section: 'goal', state: 'written' },
          { section: 'approach', state: 'empty' },
          { section: 'decisions', state: 'unfinished' },
          { section: 'steps', state: 'written' },
          { section: 'openQuestions', state: 'empty' }
        ],
  ...dates
})

const plan = item(1, {
  title: 'Under 400 ms',
  content: {
    kind: 'plan',
    goal: 'Answer in **400 ms**.',
    approach: '',
    decisions: [{ title: 'Send receipts later', why: 'Nobody waits.', insteadOf: '' }],
    steps: ['Keep the connection warm', 'Price the basket once'],
    openQuestions: ''
  }
})

const raft = item(2, {
  title: 'Raft in one page',
  content: {
    kind: 'document',
    text: 'One leader takes every write.',
    screens: 'headings'
  }
})

/** What the core holds, the changes that reached it, and the failure that each call of a command meets. */
let kept: Item[]

let links: [string, string][]

let changes: ItemDetails[]

let failures: Record<string, string>

let savedBefore: string | null

let timesClosed: number

beforeEach(() => {
  localStorage.clear()
  kept = [plan, raft]
  links = []
  changes = []
  failures = {}
  savedBefore = null
  timesClosed = 0
  const at = ({ id, revision }: { id: string; revision?: number }) => {
    const found = kept.find((item) => item.id === id)
    const code = !found ? 'item.not-found' : revision && found.revision !== revision && 'item.changed'
    if (code) {
      throw { kind: 'user', code, message: code }
    }
    return found!
  }
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    const code = failures[command]
    if (code) {
      throw { kind: 'user', code, message: code }
    }
    switch (command) {
      case 'plugin:window|close':
        timesClosed += 1
        return null
      case 'list_workspaces':
        return [acme, { ...acme, id: STUDIO, name: 'Studio', isPersonal: false }]
      case 'list_projects':
        return [checkout, teach]
      case 'read_last_saved':
        return { at: savedBefore }
      case 'list_folders':
      case 'list_recent_items':
      case 'list_announcements':
      case 'list_pins':
      case 'list_reminders':
        return []
      case 'list_items':
        return kept
          .filter((i) => i.projectId === (args as ItemOfPlace).projectId)
          .map(({ id, folderId, place, revision, details, updatedAt }) => ({
            id,
            folderId,
            place,
            revision,
            updatedAt,
            kind: details.content.kind,
            title: details.title,
            linked: links.filter((link) => link.includes(id)).map(([one, other]) => (one === id ? other : one))
          }))
      case 'read_item':
        return at(args as ItemOfPlace)
      case 'create_item': {
        const { id, projectId, details } = args as NewItem
        const created = { ...item(0, details), id, projectId }
        kept = [...kept, created]
        return created
      }
      case 'change_item': {
        const change = args as ItemChange
        const before = at(change)
        const { details } = change
        const changed = { ...before, details, revision: before.revision + 1 }
        changes.push(details)
        kept = kept.map((other) => (other === before ? changed : other))
        return changed
      }
      case 'delete_item': {
        const gone = at(args as ItemDeletion)
        kept = kept.filter((other) => other !== gone)
        links = links.filter((link) => !link.includes(gone.id))
        return null
      }
      case 'link_items': {
        const { id, otherId } = args as ItemLink
        links.push([id, otherId])
        return null
      }
      case 'unlink_items': {
        const { id, otherId } = args as ItemLink
        links = links.filter((link) => !(link.includes(id) && link.includes(otherId)))
        return null
      }
      default:
        return undefined
    }
  })
})

// Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
document.elementFromPoint = () => null

const user = userEvent.setup()

const main = () => within(screen.getByRole('main'))

const mainAgain = async () => within(await screen.findByRole('main'))

const button = (name: string | RegExp) => main().getByRole('button', { name })

const field = (name: string) => screen.getByRole('textbox', { name })

const valueOf = (name: string) => (field(name) as HTMLTextAreaElement).value

/** Writes at the start of an editor, which is where its cursor is at first. */
const write = async (name: string, text: string) => {
  await user.click(field(name))
  await user.paste(text)
}

const tab = (name: string) => within(screen.getByRole('navigation', { name: 'Tabs' })).queryByRole('button', { name })

/** The title bar's way to Home. */
const homeButton = () =>
  within(screen.getAllByRole('banner')[0]).getByRole('button', {
    name: 'Home'
  })

/** Goes to the workspace's home from a project, which stays open. */
const goHome = async () => {
  await user.click(homeButton())
}

const textOf = (id: string) => {
  const { content } = kept.find((item) => item.id === id)!.details
  return 'text' in content ? content.text : content
}

/** Starts Strander, which enters the only workspace. */
const enter = async () => {
  render(<App />)
  await screen.findByRole('textbox', { name: 'Write something down' })
  await main().findByRole('listbox', { name: 'Projects' })
}

/** Goes to a project by the title bar's menu. */
const goTo = async (name: string) => {
  await user.click(
    screen.getByRole('button', {
      name: /^Choose a project$|go to another project$/
    })
  )
  await user.click(screen.getByRole('menuitem', { name }))
}

/** Picks something new in the title bar. */
const create = async (name: string) => {
  await user.click(screen.getByRole('button', { name: 'New' }))
  await user.click(screen.getByRole('menuitem', { name }))
}

/** Asks to delete the item on screen. */
const askToDelete = async () => {
  await user.click(button('More'))
  await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
}

/** Opens the project's home, or one of its items. */
const show = async (title?: string) => {
  await enter()
  await goTo('Checkout speed')
  const row = await main().findByRole('button', { name: /Under 400 ms/ })
  if (!title) {
    return
  }
  await user.click(title === plan.details.title ? row : button(new RegExp(title)))
  await main().findByRole('heading', { level: 1, name: title })
}

const expectAccessible = async (within = document.body) => {
  // jsdom lays nothing out, so contrast is checked on the tokens instead.
  const rules = { 'color-contrast': { enabled: false } }
  const { violations } = await axe.run(within, { rules })
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
}

describe('the home of a project', () => {
  it('should list its plans and its documents, and say when there are none', async () => {
    await show()

    const names = (list: string) =>
      within(main().getByRole('list', { name: list }))
        .getAllByRole('button')
        .map(({ textContent }) => textContent)
    expect(names('Plans')).toEqual([expect.stringContaining('Under 400 ms')])
    expect(names('Documents')).toEqual([expect.stringContaining('Raft in one page')])
    await expectAccessible()

    await goHome()
    await goTo('Teach consensus')
    await main().findByText('No plans yet.')
    expect(main().getByText('No documents yet.')).toBeTruthy()
  })

  it('should say why its items cannot be read, and try again', async () => {
    await enter()
    failures.list_items = 'item.damaged'
    await goTo('Checkout speed')
    expect((await screen.findByRole('alert')).textContent).toContain('Strander left it untouched')
    failures = {}

    await user.click(button('Try again'))

    await main().findByRole('button', { name: /Under 400 ms/ })
  })
})

describe('a plan', () => {
  it('should have every section of the format in order, also the empty ones', async () => {
    await show('Under 400 ms')

    const headings = main().getAllByRole('heading', { level: 2 })
    expect(headings.map(({ textContent }) => textContent)).toEqual([
      'Goal',
      'Approach',
      'Decisions',
      'Steps',
      'Open questions'
    ])
    expect(field('Approach').textContent).toBe('')
    expect(main().getByText('400 ms').tagName).toBe('STRONG')
    expect(valueOf('Why')).toBe('Nobody waits.')
    await user.click(screen.getByRole('button', { name: 'Details' }))
    const format = screen.getByText('Plan format').parentElement!
    expect(
      within(format)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent)
    ).toEqual(['Goal', 'ApproachEmpty', 'DecisionsUnfinished', 'Steps', 'Open questionsEmpty'])
    await expectAccessible()
  })

  it('should be created with a title, and be there to write at once', async () => {
    await show()
    await user.click(button('New plan'))
    await user.click(screen.getByRole('button', { name: 'Create plan' }))
    expect(screen.getByText('Give the plan a name.')).toBeTruthy()

    await user.type(field('Name'), 'Rollout{Enter}')

    const goal = await screen.findByRole('textbox', { name: 'Goal' })
    await waitFor(() => expect(document.activeElement).toBe(goal))
    await user.paste('Everyone has it.')
    await main().findByText('Saved')
    await expectAccessible()
    expect(kept.at(-1)!.details).toMatchObject({
      title: 'Rollout',
      content: { goal: 'Everyone has it.' }
    })
  })

  it('should have the focus once it is created from the menu', async () => {
    await show('Under 400 ms')
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.click(screen.getByRole('menuitem', { name: 'New document' }))
    await user.type(field('Name'), 'Rollout{Enter}')

    const text = await screen.findByRole('textbox', { name: 'Text' })
    await waitFor(() => expect(document.activeElement).toBe(text))
  })

  it('should take decisions and steps by keyboard, and leave out blank ones', async () => {
    await show('Under 400 ms')
    await user.click(field('Step 1'))
    await user.keyboard('{Enter}Measure it{Enter}')
    await user.click(button('Add a decision'))
    await user.click(button('Add a decision'))
    const decision = within(screen.getByRole('listitem', { name: 'Decision 2' }))
    await user.type(decision.getByRole('textbox', { name: 'Why' }), 'It is simple')

    await main().findByText('Saved')
    expect(textOf(plan.id)).toMatchObject({
      steps: ['Keep the connection warm', 'Measure it', 'Price the basket once'],
      decisions: [{ title: 'Send receipts later' }, { title: null, why: 'It is simple', insteadOf: '' }]
    })
  })

  it('should leave the focus in a field that the person has gone to meanwhile', async () => {
    kept = [
      plan,
      {
        ...raft,
        details: {
          ...raft.details,
          content: { kind: 'document', text: '', screens: 'headings' }
        }
      }
    ]
    await show()
    const frames: FrameRequestCallback[] = []
    const later = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame))
    await user.click(button(/Raft in one page/))
    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })
    await user.click(field('Name'))
    later.mockRestore()

    act(() => frames.forEach((frame) => frame(0)))

    expect(document.activeElement).toBe(field('Name'))
  })

  it('should take an empty step away with Backspace, and go to the one before', async () => {
    await show('Under 400 ms')
    await user.clear(field('Step 2'))

    await user.keyboard('{Backspace}')

    expect(screen.queryByRole('textbox', { name: 'Step 2' })).toBeNull()
    expect(document.activeElement).toBe(field('Step 1'))
    await main().findByText('Saved')
    expect(textOf(plan.id)).toMatchObject({
      steps: ['Keep the connection warm']
    })
  })
})

describe('what is typed', () => {
  it('should save itself once the person rests', async () => {
    await show('Raft in one page')

    await write('Text', 'Then it dies. ')

    await main().findByText('Saving')
    await main().findByText('Saved')
    expect(textOf(raft.id)).toBe('Then it dies. One leader takes every write.')
    expect(changes).toHaveLength(1)
  })

  it('should be saved at once when the person goes elsewhere', async () => {
    await show('Raft in one page')
    await write('Text', 'Then it dies. ')

    await goHome()

    await waitFor(() => expect(textOf(raft.id)).toContain('Then it dies.'))
  })

  it('should keep the last name while there is none', async () => {
    await show('Raft in one page')
    await user.clear(field('Name'))
    await write('Text', 'Then it dies. ')
    expect(main().getByText(/keeps its last name/)).toBeTruthy()

    await user.click(tab('Overview')!)

    await user.click(await screen.findByRole('row', { name: /Raft in/ }))
    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })
    expect(textOf(raft.id)).toContain('Then it dies.')
  })

  it('should stay when it cannot be saved, also after the person left, until it is', async () => {
    await show('Raft in one page')
    await write('Text', 'Then it dies. ')
    failures.change_item = 'app.internal'
    await user.click(tab('Overview')!)
    await screen.findByText('Not saved: Raft in one page')

    await user.click(tab('Raft in one page')!)
    expect(field('Text').textContent).toContain('it dies.')
    failures = {}
    await user.click(button('Try again'))

    await main().findByText('Saved')
    expect(textOf(raft.id)).toContain('Then it dies.')
    expect(screen.queryByText(/^Not saved/)).toBeNull()
  })

  it('should stay when it cannot be saved and the window fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await show('Raft in one page')
    failures.change_item = 'app.internal'
    await write('Text', 'Then it dies. ')
    await user.click(tab('Overview')!)
    await screen.findByText('Not saved: Raft in one page')
    drawing.fails = true
    await user.click(screen.getByRole('button', { name: 'Contents' }))
    await screen.findByText(/^Something went wrong in Strander/)
    drawing.fails = false

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Not saved: Raft in one page')).toBeTruthy()
  })

  it('should not go over a change from elsewhere until the person says so', async () => {
    await show('Raft in one page')
    kept = [plan, { ...raft, revision: 7 }]
    await write('Text', 'Then it dies. ')
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('changed after you opened it')
    await write('Text', 'Then another. ')
    expect(changes).toEqual([])

    await user.click(button('Try again'))

    await main().findByText('Saved')
    expect(textOf(raft.id)).toContain('Then another.')
  })

  it('should lose the signs that the core refuses', async () => {
    await show('Raft in one page')
    await write('Text', '\u0007Bell\u000b ')

    await main().findByText('Saved')
    expect(textOf(raft.id)).toBe('Bell One leader takes every write.')
  })
})

describe('the time of the last save', () => {
  const status = () => within(screen.getByRole('contentinfo'))

  it('should be that of a link too, which has no date', async () => {
    await show('Under 400 ms')
    expect(status().getByText('Saved 1 December')).toBeTruthy()
    if (!screen.queryByRole('region', { name: 'Details' })) {
      await user.click(screen.getByRole('button', { name: 'Details' }))
    }
    await user.click(screen.getByRole('button', { name: /Link another item/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Raft/ }))

    await status().findByText(/^Saved \d\d:\d\d$/)
  })

  it("should be at the workspace's home that of what an earlier launch saved in a project", async () => {
    savedBefore = '2026-12-04T20:19:00Z'

    await enter()

    await status().findByText('Saved 4 December')
  })

  it('should be that of the records when the core cannot tell more', async () => {
    failures.read_last_saved = 'records.unavailable'

    await enter()

    expect(status().getByText('Saved 1 December')).toBeTruthy()
  })

  it('should be that of a deletion, also on another page', async () => {
    await show('Raft in one page')
    await askToDelete()
    await user.click(screen.getByRole('button', { name: 'Delete document' }))
    await status().findByText(/^Saved \d\d:\d\d$/)

    await goHome()

    await main().findByRole('textbox', { name: 'Write something down' })
    expect(status().getByText(/^Saved \d\d:\d\d$/)).toBeTruthy()
  })
})

describe('a project that the person comes back to', () => {
  it('should be where they left it, with its tabs', async () => {
    await show('Raft in one page')
    await user.click(homeButton())
    expect(main().getByRole('textbox', { name: 'Write something down' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Choose a project' }))
    await user.click(screen.getByRole('menuitem', { name: 'Checkout speed' }))

    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })
    expect(tab('Raft in one page')).toBeTruthy()
  })
})

describe('the keys of the tabs', () => {
  const heading = (name: string) => main().findByRole('heading', { level: 1, name })

  it('should go to the next one and the one before, and close the one on screen', async () => {
    await show('Under 400 ms')
    await user.click(screen.getByRole('row', { name: 'Raft in one page' }))
    await heading('Raft in one page')
    const next = () => user.keyboard('{Meta>}{Shift>}[BracketRight]{/Shift}{/Meta}')

    await next()
    await heading('Checkout speed')
    // The home page stays, so the key closes the window.
    await user.keyboard('{Meta>}w{/Meta}')
    expect(timesClosed).toBe(1)
    await next()
    await heading('Under 400 ms')
    await user.keyboard('{Meta>}{Shift>}[BracketLeft]{/Shift}{/Meta}')
    await heading('Checkout speed')
    await next()
    await heading('Under 400 ms')

    await user.keyboard('{Meta>}w{/Meta}')
    await heading('Raft in one page')
    expect(tab('Under 400 ms')).toBeNull()
    expect(timesClosed).toBe(1)
  })
})

describe('the way back and forward', () => {
  const back = () => user.keyboard('{Meta>}[BracketLeft]{/Meta}')
  const forward = () => user.keyboard('{Meta>}[BracketRight]{/Meta}')
  const arrow = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
  const heading = (name: string) => main().findByRole('heading', { level: 1, name })
  const openRow = (name: string) => user.click(screen.getByRole('row', { name }))

  it('should lead through what was open, across projects and Home, by the keys and the arrows', async () => {
    await enter()
    expect(arrow('Back').disabled).toBe(true)
    await goTo('Checkout speed')
    await main().findByRole('button', { name: /Under 400 ms/ })
    await openRow('Under 400 ms')
    await heading('Under 400 ms')
    await goTo('Teach consensus')
    await heading('Teach consensus')
    expect(arrow('Forward').disabled).toBe(true)

    await back()
    await heading('Under 400 ms')
    await back()
    await heading('Checkout speed')
    await user.click(arrow('Back'))
    await main().findByRole('textbox', { name: 'Write something down' })
    await back()
    expect(arrow('Back').disabled).toBe(true)

    await user.click(arrow('Forward'))
    await heading('Checkout speed')
    await forward()
    await heading('Under 400 ms')
    await forward()
    await heading('Teach consensus')
    expect(arrow('Forward').disabled).toBe(true)
  })

  it('should open a closed tab again, and forget what was ahead once the person goes elsewhere', async () => {
    await show('Under 400 ms')
    await openRow('Raft in one page')
    await heading('Raft in one page')
    await user.click(tab('Close Raft in one page')!)
    await heading('Under 400 ms')

    await back()
    await heading('Raft in one page')
    expect(tab('Raft in one page')).toBeTruthy()
    await openRow('Overview')
    await heading('Checkout speed')
    expect(arrow('Forward').disabled).toBe(true)
  })

  it('should save what is typed', async () => {
    await show('Raft in one page')
    await write('Text', 'Then it dies. ')
    await back()
    await heading('Checkout speed')
    await waitFor(() => expect(textOf(raft.id)).toContain('Then it dies.'))
  })

  it('should pass by what was deleted, also from another project', async () => {
    await show('Under 400 ms')
    await openRow('Raft in one page')
    await heading('Raft in one page')
    await askToDelete()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /Delete/
      })
    )
    await heading('Under 400 ms')
    await goTo('Teach consensus')
    await heading('Teach consensus')

    await back()
    await heading('Under 400 ms')
    await back()
    await heading('Checkout speed')
  })

  it('should do nothing behind a dialog', async () => {
    await show('Raft in one page')
    await askToDelete()
    await back()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')
    await heading('Raft in one page')
  })
})

describe('links', () => {
  it('should be made by title, seen from both ends, and taken away', async () => {
    await show('Under 400 ms')
    await user.click(screen.getByRole('button', { name: 'Details' }))
    await user.click(screen.getByRole('button', { name: /Link another item/ }))
    await user.keyboard('raft')
    await user.click(await screen.findByRole('menuitem', { name: /Raft/ }))

    const details = () => within(screen.getByRole('region', { name: 'Details' }))
    await user.click(await details().findByRole('button', { name: 'Raft in one page' }))
    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })
    await expectAccessible()
    await user.click(
      details().getByRole('button', {
        name: 'Remove the link to Under 400 ms'
      })
    )

    await waitFor(() => expect(details().queryByRole('button', { name: 'Under 400 ms' })).toBeNull())
    expect(links).toEqual([])
  })
})

describe('the items around the open one', () => {
  it('should have a tab each, which closes onto its neighbour', async () => {
    await show('Under 400 ms')
    await user.click(screen.getByRole('row', { name: 'Raft in one page' }))
    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })

    await user.click(tab('Close Raft in one page')!)

    await main().findByRole('heading', { level: 1, name: 'Under 400 ms' })
    expect(tab('Raft in one page')).toBeNull()
    await user.click(tab('Close Under 400 ms')!)
    await main().findByRole('heading', { level: 1, name: 'Checkout speed' })
  })

  it('should go on being written when the tab of another is closed', async () => {
    await show('Under 400 ms')
    await user.click(screen.getByRole('row', { name: 'Raft in one page' }))
    await main().findByRole('heading', { level: 1, name: 'Raft in one page' })

    await user.click(tab('Close Under 400 ms')!)
    await write('Text', 'Then it dies. ')

    await main().findByText('Saved')
    expect(textOf(raft.id)).toContain('Then it dies.')
  })

  it('should be deleted after a question', async () => {
    await show('Raft in one page')
    await askToDelete()
    const dialog = screen.getByRole('dialog', {
      name: 'Delete “Raft in one page”?'
    })
    expect(kept).toHaveLength(2)

    await user.click(within(dialog).getByRole('button', { name: /Delete/ }))

    await screen.findByRole('heading', { level: 1, name: 'Checkout speed' })
    expect(kept).toEqual([plan])
    expect(screen.queryByText('Raft in one page')).toBeNull()
  })
})

describe('what a workspace has of its own', () => {
  const own = (last: number, title: string, details: Partial<Item> = {}) => ({
    ...item(last, {
      title,
      content: { kind: 'document', text: title, screens: 'headings' }
    }),
    projectId: null,
    ...details
  })
  const scratches = () => kept.filter(({ details }) => details.content.kind === 'scratch')

  it('should keep its documents apart from those of a project', async () => {
    await enter()
    expect(screen.queryByText('Raft in one page')).toBeNull()
    await create('New document')
    await user.type(field('Name'), 'Holidays{Enter}')
    await screen.findByRole('textbox', { name: 'Text' })
    await main().findByRole('heading', { level: 1, name: 'Holidays' })
    expect(kept.at(-1)).toMatchObject({ projectId: null })

    await user.click(screen.getByRole('row', { name: 'Today' }))
    await goTo('Checkout speed')

    const documents = await main().findByRole('list', { name: 'Documents' })
    expect(within(documents).getAllByRole('button')).toHaveLength(1)
    expect(tab('Holidays')).toBeNull()
    expect(screen.queryByRole('row', { name: 'Holidays' })).toBeNull()
    await goHome()
    await user.click(screen.getByRole('row', { name: 'Holidays' }))
    await main().findByRole('heading', { level: 1, name: 'Holidays' })
    await expectAccessible()
  })

  it('should take a scratch without a question, under a name of its own that can be changed', async () => {
    kept = [plan, raft, own(3, 'scratch1')]
    await show()
    await user.click(screen.getByRole('button', { name: 'New' }))
    await user.click(screen.getByRole('menuitem', { name: 'New scratch' }))
    const text = await screen.findByRole('textbox', { name: 'Scratch' })
    await waitFor(() => expect(document.activeElement).toBe(text))
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(text)
    await user.paste('## Hello')
    await main().findByText('Saved')
    await expectAccessible()
    expect(tab('scratch2')).toBeTruthy()

    await user.clear(field('Name'))
    await user.type(field('Name'), 'Ideas')
    await waitFor(() => expect(tab('Ideas')).toBeTruthy())
    await user.click(tab('Overview')!)
    await user.click(await screen.findByRole('row', { name: 'Ideas' }))

    // It is there to write in at once, also when it is opened again.
    await screen.findByRole('textbox', { name: 'Scratch' })
    expect(scratches()).toMatchObject([
      {
        projectId: null,
        details: { title: 'Ideas', content: { text: '## Hello' } }
      }
    ])
  })

  it('should not keep a scratch that is left without a word', async () => {
    await enter()
    await create('New scratch')
    await screen.findByRole('textbox', { name: 'Scratch' })
    expect(scratches()).toHaveLength(1)
    // The tab that is open leads nowhere else.
    await user.click(tab('scratch1')!)
    expect(screen.getByRole('textbox', { name: 'Scratch' })).toBeTruthy()

    await user.click(tab('Overview')!)

    await waitFor(() => expect(scratches()).toEqual([]))
    expect(screen.queryByRole('row', { name: 'scratch1' })).toBeNull()
  })

  it('should delete a scratch after a question', async () => {
    kept = [
      own(3, 'Ask Lina', {
        details: {
          title: 'Ask Lina',
          content: { kind: 'scratch', text: 'Ask Lina' }
        }
      })
    ]
    await enter()
    await user.click(await screen.findByRole('row', { name: 'Ask Lina' }))
    const text = await screen.findByRole('textbox', { name: 'Scratch' })
    await waitFor(() => expect(document.activeElement).toBe(text))
    await askToDelete()
    await user.click(screen.getByRole('button', { name: 'Delete scratch' }))

    await (await mainAgain()).findByRole('textbox', { name: 'Write something down' })
    expect(kept).toEqual([])
  })

  it('should say why a scratch was not created, and try again', async () => {
    await enter()
    failures.create_item = 'item.too-many'
    await create('New scratch')
    await screen.findByRole('alert')
    failures = {}

    await user.click(button('Try again'))

    await screen.findByRole('textbox', { name: 'Scratch' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should show those of a project that changed last, and lead to a page with all', async () => {
    kept = Array.from({ length: 24 }, (_, at) =>
      own(1, `Document ${at + 1}`, {
        projectId: checkout.id,
        id: `0193b5e2-7c4a-7d3e-9f21-${String(at).padStart(12, '0')}`,
        updatedAt: new Date(Date.UTC(2026, 11, at + 1)).toISOString()
      })
    )
    await enter()
    await goTo('Checkout speed')
    const documents = await main().findByRole('list', { name: 'Documents' })
    expect(
      within(documents)
        .getAllByRole('button')
        .map(({ textContent }) => textContent?.slice(0, 11))
    ).toEqual([24, 23, 22, 21, 20].map((day) => `Document ${day}`))
    // The contents have each one where a person looks for it, in the order of the names.
    const inTree = within(screen.getByRole('treegrid'))
      .getAllByRole('row')
      .map(({ textContent }) => textContent)
      .slice(1)
    expect(inTree).toEqual(Array.from({ length: 24 }, (_, at) => `Document ${at + 1}`))

    await user.click(main().getByRole('button', { name: 'Show all 24 documents' }))

    expect(screen.getAllByRole('option')).toHaveLength(24)
    expect(tab('Documents')!.getAttribute('aria-current')).toBe('page')
    await expectAccessible()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')))
    await user.keyboard('document 3{Enter}')
    await main().findByRole('heading', { level: 1, name: 'Document 3' })
    await user.click(tab('Close Documents')!)
    expect(tab('Documents')).toBeNull()
  })

  it('should keep what could not be saved while another workspace is chosen', async () => {
    kept = [own(1, 'Holidays')]
    await enter()
    await user.click(await screen.findByRole('row', { name: 'Holidays' }))
    await screen.findByRole('textbox', { name: 'Text' })
    failures.change_item = 'app.internal'
    await write('Text', 'July: ')
    await goHome()
    await user.click(await main().findByRole('button', { name: /Studio$/ }))
    await user.click(await screen.findByRole('button', { name: /^In this window/ }))

    await main().findByRole('heading', { level: 1, name: 'Studio' })
    expect(await screen.findByText('Not saved: Holidays')).toBeTruthy()
  })
})

describe('a document that is presented', () => {
  const text = 'One leader.\n\n## Why\n\nIt settles all.\n\n### And then\n\nMore.'
  const long = {
    ...raft,
    details: {
      ...raft.details,
      content: { kind: 'document', text, screens: 'headings' } as const
    }
  }
  const place = () => screen.getByRole('status', { name: /^Screen/ })

  it('should open over the window from its keys, and give the page back', async () => {
    kept = [plan, long]
    await show('Raft in one page')
    await screen.findByRole('textbox', { name: 'Text' })

    await user.keyboard('{Control>}{Alt>}[KeyP]{/Alt}{/Control}')

    const shown = await screen.findByRole('dialog', {
      name: 'Presenting Raft in one page'
    })
    expect(within(shown).getByText('One leader.')).toBeTruthy()
    expect(within(shown).queryByText('It settles all.')).toBeNull()
    // What is behind it is out of reach in a browser, and only hidden here.
    await expectAccessible(shown)
    await user.keyboard('{ArrowRight}')
    expect(within(shown).getByText('It settles all.')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(changes).toEqual([])
  })

  it('should keep with it where a new screen starts, and present what is typed by now', async () => {
    kept = [plan, long]
    await show('Raft in one page')
    await screen.findByRole('textbox', { name: 'Text' })
    await write('Text', 'Now ')

    await user.click(button('More'))
    await user.hover(screen.getByRole('menuitem', { name: 'New screen at' }))
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Headings and small headings'
      })
    )
    await waitFor(() =>
      expect(changes.at(-1)?.content).toMatchObject({
        text: `Now ${text}`,
        screens: 'all-headings'
      })
    )

    await user.click(button('More'))
    await user.click(await screen.findByRole('menuitem', { name: /^Present/ }))
    const shown = await screen.findByRole('dialog')
    expect(within(shown).getByText('Now One leader.')).toBeTruthy()
    expect(place().getAttribute('aria-label')).toBe('Screen 1 of 3')
  })

  it('should be offered under the right button on its page and on its tab', async () => {
    await show('Under 400 ms')
    await user.pointer({
      keys: '[MouseRight]',
      target: tab('Under 400 ms')!
    })
    await screen.findByRole('menuitem', { name: /^Move left/ })
    expect(screen.queryByRole('menuitem', { name: /^Present/ })).toBeNull()
    await user.keyboard('{Escape}')

    await user.click(tab('Overview')!)
    await user.click(button(/Raft in one page/))
    for (const isOpen of [true, false]) {
      if (!isOpen) {
        await user.click(tab('Under 400 ms')!)
      }
      await user.pointer({
        keys: '[MouseRight]',
        target: tab('Raft in one page')!
      })
      await screen.findByRole('menuitem', { name: /^Present/ })
      expect(screen.getAllByRole('menu')).toHaveLength(1)
      if (isOpen) {
        await user.keyboard('{Escape}')
      }
    }
    await user.click(screen.getByRole('menuitem', { name: /^Present/ }))
    await screen.findByRole('dialog', { name: 'Presenting Raft in one page' })
    await user.keyboard('{Escape}')

    await user.pointer({
      keys: '[MouseRight]',
      target: screen.getByRole('article')
    })
    await screen.findByRole('menuitem', { name: /^Present/ })
    expect(screen.getAllByRole('menu')).toHaveLength(1)
  })

  it('should be offered for a document alone', async () => {
    await show('Under 400 ms')
    await user.click(button('More'))

    await screen.findByRole('menuitem', { name: 'Delete' })
    expect(screen.queryByRole('menuitem', { name: /^Present/ })).toBeNull()
  })
})
