import { mockIPC } from '@tauri-apps/api/mocks'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { NewsSince } from '@ipc/types/news-since'
import type { OpenNow } from '@ipc/types/open-now'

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

const document_ = (last: string, title: string, projectId: string | null): Item => ({
  id: id(last),
  projectId,
  folderId: null,
  place: 1,
  revision: 1,
  details: {
    title,
    content: { kind: 'document', text: `${title}.`, screens: 'headings' }
  },
  ...dates
})

let kept: Item[]

let saved: ItemChange[]

let noted: OpenNow[]

let timesClosed: number

let changes: number

let wake: () => void

/** Deletes an item as another window does, which this one hears of. */
const deleteElsewhere = async (title: string) => {
  kept = kept.filter(({ details }) => details.title !== title)
  changes++
  await act(async () => wake())
}

beforeEach(() => {
  localStorage.clear()
  kept = [
    document_('eb1', 'Raft', project.id),
    document_('eb2', 'Paxos', project.id),
    document_('eb3', 'Diary', null),
    document_('eb4', 'Letters', null)
  ]
  saved = []
  noted = []
  timesClosed = 0
  changes = 0
  wake = () => {}
  mockIPC(async (command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'plugin:window|close':
        timesClosed += 1
        return null
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'note_open':
        noted.push(args as OpenNow)
        return null
      case 'watch_window':
        if ((args as NewsSince).version === changes + 1) {
          await new Promise<void>((resolve) => (wake = resolve))
        }
        return { version: changes + 1, changes, closings: 0, isAlone: false, shows: null }
      case 'watch_agents':
        if ((args as { version: number }).version === 1) {
          return new Promise(() => {})
        }
        return {
          ...{ version: 1, changes: 0, isOn: true },
          ...{ allowed: [], waiting: [], agents: [], claims: [] }
        }
      case 'list_activity':
      case 'list_linked_tickets':
      case 'list_folders':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_linked_folders':
      case 'list_codebases':
      case 'list_trackers':
        return []
      case 'list_items':
        return kept
          .filter((one) => one.projectId === (args as ItemOfPlace).projectId)
          .map(({ details, ...item }) => ({
            ...item,
            kind: details.content.kind,
            title: details.title,
            linked: []
          }))
      case 'delete_item':
        kept = kept.filter((one) => one.id !== (args as ItemOfPlace).id)
        return null
      case 'read_item':
        return kept.find((one) => one.id === (args as ItemOfPlace).id)
      case 'change_item': {
        const change = args as ItemChange
        const item = kept.find((one) => one.id === change.id)
        if (!item) {
          throw { kind: 'user', code: 'item.not-found' }
        }
        saved.push(change)
        const next = {
          ...item,
          revision: item.revision + 1,
          details: change.details
        }
        kept = kept.map((one) => (one === item ? next : one))
        return next
      }
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const row = (name: string) => screen.findByRole('row', { name })

const side = (name: 'left' | 'right') => within(screen.getByRole('region', { name: `at the ${name}` }))

const isSplit = () => screen.queryByRole('region', { name: 'at the right' })

/** The names of the tabs, with a star at the one on screen. */
const tabsOf = (name: string) =>
  within(screen.getByRole('navigation', { name }))
    .getAllByRole('button')
    .filter((button) => !button.getAttribute('aria-label')?.startsWith('Close'))
    .map((button) => button.textContent + (button.getAttribute('aria-current') === 'page' ? '*' : ''))

const left = () => tabsOf('Tabs at the left')

const right = () => tabsOf('Tabs at the right')

const openProject = async () => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /^Checkout/ }))
  await user.click(await row('Raft'))
  await screen.findByText('Raft.')
}

const pick = async (name: string, tab: string, row = 'Tabs') => {
  const tabs = within(screen.getByRole('navigation', { name: row }))
  await user.pointer({
    keys: '[MouseRight]',
    target: tabs.getByRole('button', { name: tab })
  })
  await user.click(await screen.findByRole('menuitem', { name }))
}

/** Raft at the left, and Paxos at the right, which is in use. */
const openBoth = async () => {
  await openProject()
  await user.click(await row('Paxos'))
  await pick('Split and move right', 'Paxos')
  await waitFor(() => expect(right()).toEqual(['Paxos*']))
}

/** Draws nothing more until it is told to, as on a Mac that has a lot to do. */
const holdFrames = () => {
  const held = new Map<number, FrameRequestCallback>()
  const holding = [
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((draw) => {
      // No id of a real frame is below zero.
      const id = -1 - held.size
      held.set(id, draw)
      return id
    }),
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      if (held.has(id)) {
        held.set(id, () => {})
      }
    })
  ]
  return () => {
    for (const one of holding) {
      one.mockRestore()
    }
    act(() => held.forEach((draw) => draw(performance.now())))
    // What was drawn can ask for one more frame.
    return act(() => new Promise<void>((drawn) => requestAnimationFrame(() => requestAnimationFrame(() => drawn()))))
  }
}

afterEach(() => vi.restoreAllMocks())

describe('two sides of the page', () => {
  it('should each have tabs of their own, one of them in use', async () => {
    await openBoth()

    expect(left()).toEqual(['Overview', 'Raft*'])
    side('left').getByText('Raft.')
    side('right').getByText('Paxos.')
    const { violations } = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
    // What an app is told goes along with the side.
    await waitFor(() => expect(noted.at(-1)?.recordId).toBe(id('eb2')))
    await user.click(side('left').getByText('Raft.'))
    await waitFor(() => expect(noted.at(-1)?.recordId).toBe(id('eb1')))
  })

  it('should open what is pressed on the one in use, unless it is there already', async () => {
    await openBoth()
    await user.click(await row('Raft'))
    expect([left(), right()]).toEqual([['Overview', 'Raft*'], ['Paxos*']])
    await user.keyboard('{Meta>}w{/Meta}')
    // The home page belongs to the left side, which has it while nothing else is open there.
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Paxos*'])
  })

  it('should lose a deleted document on the side that is not in use', async () => {
    await openBoth()
    await user.pointer({ keys: '[MouseRight]', target: await row('Raft') })
    await user.click(await screen.findByRole('menuitem', { name: /^Delete/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete document' }))
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Paxos*'])
  })

  it('should close with the last tab, by the key too, and never the window', async () => {
    await openBoth()
    await user.keyboard('{Meta>}w{/Meta}')
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Raft*'])

    await pick('Split and move right', 'Raft')
    await waitFor(() => expect(left()).toEqual(['Overview*']))
    await user.click(screen.getByRole('button', { name: 'Overview', current: 'page' }))
    await user.keyboard('{Meta>}w{/Meta}')
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Raft*'])
    expect(timesClosed).toBe(0)
  })

  it('should show the same document twice, and write it once', async () => {
    await openProject()
    await pick('Split right', 'Raft')
    await waitFor(() => expect(right()).toEqual(['Raft*']))
    const text = (name: 'left' | 'right') => side(name).getByRole('textbox', { name: 'Text' })

    await user.click(text('right'))
    await user.paste('One. ')
    await waitFor(() => expect(text('left').textContent).toBe('One. Raft.'))
    await user.click(text('left'))
    await user.paste('Two. ')
    await waitFor(() => expect(text('right').textContent).toBe(text('left').textContent))
    expect(text('right').textContent).toContain('One. ')
    expect(text('right').textContent).toContain('Two. ')

    // One side is left, and the other goes on.
    await user.click(await row('Paxos'))
    await waitFor(() => side('left').getByText('Paxos.'))
    await user.click(text('right'))
    await user.paste('Three. ')
    await waitFor(() => {
      const { content } = saved.at(-1)!.details
      expect(content.kind === 'document' && content.text).toContain('Three.')
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should keep what is pasted before the split is drawn', async () => {
    await openProject()
    const draw = holdFrames()
    await pick('Split right', 'Raft')
    await waitFor(() => expect(right()).toEqual(['Raft*']))
    const text = side('right').getByRole('textbox', { name: 'Text' })
    await user.click(text)
    await draw()
    expect(document.activeElement).toBe(text)
    await user.paste('One. ')
    expect(text.textContent).toBe('One. Raft.')
    await waitFor(() =>
      expect(saved.at(-1)?.details.content).toMatchObject({
        text: 'One. Raft.'
      })
    )
  })

  it('should leave a menu open that is opened before the split is drawn', async () => {
    await openProject()
    await user.click(await row('Paxos'))
    const draw = holdFrames()
    await pick('Split and move right', 'Paxos')
    await waitFor(() => expect(right()).toEqual(['Paxos*']))
    await user.pointer({
      keys: '[MouseRight]',
      target: within(screen.getByRole('navigation', { name: 'Tabs at the left' })).getByRole('button', { name: 'Raft' })
    })
    await screen.findByRole('menuitem', { name: 'Close the split' })
    await draw()
    await user.click(screen.getByRole('menuitem', { name: 'Close the split' }))
    await waitFor(() => expect(isSplit()).toBeNull())
  })

  it('should take the focus to the side that is made', async () => {
    await openBoth()
    await waitFor(() => expect(document.activeElement!.closest('[role=region]')).toBe(isSplit()))
  })

  it('should take the next key in the text of the other side', async () => {
    await openBoth()
    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab', altKey: true })
    // Without a wait, because a person does not wait either.
    expect(document.activeElement).toBe(side('left').getByRole('textbox', { name: 'Text' }))
  })

  it('should lead back and forward to where something was', async () => {
    await openBoth()
    await user.click(side('left').getByText('Raft.'))
    await user.keyboard('{Meta>}[BracketLeft]{/Meta}')
    await waitFor(() => expect(noted.at(-1)?.recordId).toBe(id('eb2')))
    expect([left(), right()]).toEqual([['Overview', 'Raft*'], ['Paxos*']])
    await user.keyboard('{Meta>}[BracketRight]{/Meta}')
    await waitFor(() => expect(noted.at(-1)?.recordId).toBe(id('eb1')))
  })

  it('should be reached by a key, which goes on in the text there', async () => {
    await openBoth()
    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab', altKey: true })
    await waitFor(() => expect(document.activeElement).toBe(side('left').getByRole('textbox', { name: 'Text' })))
    await waitFor(() => expect(noted.at(-1)?.recordId).toBe(id('eb1')))
  })

  it('should be made from the contents, by a key too', async () => {
    await openProject()
    const paxos = await row('Paxos')
    paxos.focus()
    await user.keyboard('{Shift>}{Enter}{/Shift}')
    await waitFor(() => expect(right()).toEqual(['Paxos*']))
    expect(left()).toEqual(['Overview', 'Raft*'])
  })

  it('should lose the tabs of what another window or an AI app deletes, at both sides', async () => {
    await openBoth()
    await deleteElsewhere('Paxos')
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Raft*'])

    await deleteElsewhere('Raft')
    await waitFor(() => expect(tabsOf('Tabs')).toEqual(['Overview*']))
  })

  it('should still name what is not saved of an item that was deleted elsewhere', async () => {
    await openBoth()
    kept = kept.filter(({ details }) => details.title !== 'Paxos')
    await user.type(side('right').getByRole('textbox', { name: 'Text' }), 'Mine. ')
    await side('right').findByRole('alert')
    await deleteElsewhere('Paxos')
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(screen.getByText('Not saved: Paxos')).toBeTruthy()
  })

  it('should become one again, with all tabs', async () => {
    await openBoth()
    await pick('Close the split', 'Raft', 'Tabs at the left')
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(tabsOf('Tabs')).toEqual(['Overview', 'Raft*', 'Paxos'])
  })

  it('should be parted by the keys, also for the next launch', async () => {
    await openBoth()
    const line = screen.getByRole('separator', {
      name: 'Resize the two sides'
    })
    // Once the side that was made has the focus.
    await waitFor(() => expect(document.activeElement!.closest('[role=region]')).toBe(isSplit()))
    line.focus()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(line.ariaValueNow).toBe('54')
    expect(localStorage.getItem('share-left')).toBe('0.54')
    await user.dblClick(line)
    expect(line.ariaValueNow).toBe('50')
  })

  it('should stay under Home, which covers both', async () => {
    render(<App />)
    await user.click(await row('Diary'))
    await screen.findByText('Diary.')
    await user.click(await row('Letters'))
    await pick('Split and move right', 'Letters')
    await waitFor(() => expect(right()).toEqual(['Letters*']))
    await user.click(screen.getByRole('row', { name: 'Today' }))
    await waitFor(() => expect(isSplit()).toBeNull())
    expect(screen.queryByText('Diary.')).toBeNull()

    await user.click(await row('Diary'))
    await waitFor(() => side('right').getByText('Letters.'))
    side('left').getByText('Diary.')
  })
})
