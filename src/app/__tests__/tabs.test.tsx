import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemOfPlace } from '@ipc/types/item-of-place'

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

/** Whether nothing can be saved now. */
let isRefused: boolean

beforeEach(() => {
  localStorage.clear()
  kept = Array.from({ length: 24 }, (_, at) => document_(`e${String(at).padStart(2, '0')}`, `Page ${at}`, project.id))
  isRefused = false
  saved = []
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'note_open':
        return null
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
      case 'read_item':
        return kept.find((one) => one.id === (args as ItemOfPlace).id)
      case 'change_item': {
        const change = args as ItemChange
        if (isRefused) {
          throw { code: 'storage.unavailable', details: {} }
        }
        saved.push(change)
        const item = kept.find((one) => one.id === change.id)!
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

/** The names of the tabs, with a star at the one on screen. */
const tabsOf = (name: string) =>
  within(screen.getByRole('navigation', { name }))
    .getAllByRole('button')
    .filter((button) => !button.getAttribute('aria-label')?.startsWith('Close'))
    .map((button) => button.textContent + (button.getAttribute('aria-current') === 'page' ? '*' : ''))

const openProject = async () => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /^Checkout/ }))
  await user.click(await row('Page 0'))
  await screen.findByText('Page 0.')
}

const pick = async (name: string, tab: string, row = 'Tabs') => {
  const tabs = within(screen.getByRole('navigation', { name: row }))
  await user.pointer({
    keys: '[MouseRight]',
    target: tabs.getByRole('button', { name: tab })
  })
  await user.click(await screen.findByRole('menuitem', { name }))
}

const open = async (...numbers: readonly number[]) => {
  for (const number of numbers) {
    await user.click(await row(`Page ${number}`))
    await screen.findByText(`Page ${number}.`)
  }
}

const names = (...numbers: readonly number[]) => numbers.map((number) => `Page ${number}`)

const upTo = (count: number) => Array.from({ length: count }, (_, at) => at)

const shown = () => tabsOf('Tabs').map((name) => name.replaceAll('*', ''))

describe('the menu of a tab', () => {
  it.each([
    ['Close other tabs', names(1)],
    ['Close all tabs', []],
    ['Close tabs to the left', names(1, 2)],
    ['Close tabs to the right', names(0, 1)]
  ])('should have "%s"', async (action, left) => {
    await openProject()
    await open(1, 2)
    await pick(action, 'Page 1')
    await waitFor(() => expect(shown()).toEqual(['Overview', ...left]))
  })

  it('should open again what was closed last, one after the other', async () => {
    await openProject()
    await open(1, 2)
    await pick('Close tabs to the left', 'Page 2')
    await waitFor(() => expect(shown()).toEqual(['Overview', 'Page 2']))
    await pick('Reopen closed tab', 'Page 2')
    await waitFor(() => expect(tabsOf('Tabs')).toEqual(['Overview', 'Page 2', 'Page 1*']))
    await pick('Reopen closed tab', 'Page 2')
    await waitFor(() => expect(tabsOf('Tabs')).toEqual(['Overview', 'Page 2', 'Page 1', 'Page 0*']))
  })
})

describe('too many tabs', () => {
  it('should close the one that was unused the longest', async () => {
    await openProject()
    await open(...upTo(20).slice(1), 0, 20)
    await waitFor(() => expect(shown()).toEqual(['Overview', ...names(0, ...upTo(21).slice(2))]))
  })

  it('should leave one whose text could not be saved', async () => {
    await openProject()
    isRefused = true
    await user.click(screen.getByRole('textbox', { name: 'Text' }))
    await user.paste('Not lost. ')
    await open(...upTo(21).slice(1))
    await waitFor(() => expect(shown()).toEqual(['Overview', ...names(0, ...upTo(21).slice(2))]))
    isRefused = false
    await user.click(screen.getByRole('button', { name: 'Page 0' }))
    await screen.findByText(/Not lost\./)
  })
})
