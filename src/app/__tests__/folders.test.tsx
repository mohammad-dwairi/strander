import { mockIPC } from '@tauri-apps/api/mocks'
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import type { Folder } from '@ipc/types/folder'
import type { FolderChange } from '@ipc/types/folder-change'
import type { FolderDeletion } from '@ipc/types/folder-deletion'
import type { FolderMove } from '@ipc/types/folder-move'
import type { FolderSort } from '@ipc/types/folder-sort'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemKind } from '@ipc/types/item-kind'
import type { ItemMove } from '@ipc/types/item-move'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { MoveElsewhere } from '@ipc/types/move-elsewhere'
import type { NewFolder } from '@ipc/types/new-folder'
import type { NewItem } from '@ipc/types/new-item'
import { withMove } from '@records/folder/tree'
import { menuNames } from './menu-names'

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

const acme = {
  ...workspace,
  ...{ id: id('ea9'), name: 'Acme', initials: null, isPersonal: false }
}

const project = {
  id: id('e01'),
  workspaceId: workspace.id,
  revision: 1,
  colour: 'teal',
  details: { name: 'Checkout speed', description: '' },
  ...dates
}

/** Each new one stands after the ones before it. */
let count = 0

const folder = (last: string, name: string, parent?: string): Folder => ({
  id: id(last),
  parentId: parent ? id(parent) : null,
  place: ++count,
  revision: 1,
  name,
  ...dates
})

const item = (last: string, kind: ItemKind, title: string, parent?: string): ItemSummary => ({
  id: id(last),
  folderId: parent ? id(parent) : null,
  place: ++count,
  kind,
  title,
  revision: 1,
  linked: [],
  hasNewVersion: false,
  hasNewAnswer: false,
  updatedAt: dates.updatedAt
})

/** What the project holds, what the workspace itself holds, and the failure that each command meets. */
let folders: Folder[]

let items: ItemSummary[]

let own: ItemSummary[]

let failures: Record<string, string>

/** The folders that were sorted, or null for the top level. */
let sorted: (string | null)[]

/** What was moved to another place. */
let left: MoveElsewhere[]

/** Moves something as the core does it. */
const moveTo = (move: { id: string; beforeId: string | null }, to: string | null) => {
  ;({ folders, items } = withMove(folders, items, move, { ...move, to }))
}

beforeEach(() => {
  localStorage.clear()
  folders = [folder('ec1', 'Payments'), folder('ec2', 'API', 'ec1'), folder('ec3', 'Research')]
  items = [
    item('eb1', 'canvas', 'Under 400 ms'),
    item('eb2', 'document', 'Raft in one page', 'ec3'),
    item('eb3', 'document', 'Errors', 'ec2')
  ]
  own = [item('eb8', 'scratch', 'scratch1')]
  failures = {}
  sorted = []
  left = []
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    const code = failures[command]
    if (code) {
      throw { kind: 'user', code, message: code }
    }
    const isOfProject = (args as { projectId?: string }).projectId
    const isOfAcme = (args as { workspaceId?: string }).workspaceId === acme.id
    switch (command) {
      case 'list_workspaces':
        return [workspace, acme]
      case 'list_projects':
        return isOfAcme ? [] : [project]
      case 'list_recent_items':
        return (isOfProject ? items : []).map((item) => ({ projectId: project.id, item, app: null }))
      case 'list_linked_folders':
      case 'list_codebases':
      case 'list_trackers':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
        return []
      case 'read_last_saved':
        return { at: null }
      case 'list_folders':
        if (isOfAcme) {
          return isOfProject ? [] : [folder('ec8', 'Handbook')]
        }
        return isOfProject ? folders : []
      case 'list_items':
        return isOfProject ? items : own
      case 'read_item':
      case 'create_item': {
        const { id, details, folderId } = args as NewItem
        const known = [...items, ...own].find((item) => item.id === id)
        if (!known) {
          const { title, content } = details
          const { kind } = content
          items = [...items, { ...item('eb9', kind, title), id, folderId }]
        }
        const kind = known?.kind ?? details.content.kind
        const content =
          kind === 'canvas' ? { kind, nodes: [], edges: [], background: 'dots' } : { kind, text: 'One leader.' }
        return {
          id,
          projectId: isOfProject ?? null,
          folderId: known?.folderId ?? folderId ?? null,
          place: known?.place ?? items.at(-1)!.place,
          revision: 1,
          details: { title: known?.title ?? details.title, content },
          ...dates
        }
      }
      case 'move_elsewhere': {
        left.push(args as MoveElsewhere)
        const { id } = args as MoveElsewhere
        items = items.filter((item) => item.id !== id && item.folderId !== id)
        folders = folders.filter((folder) => folder.id !== id)
        return null
      }
      case 'move_item': {
        const move = args as ItemMove
        if (isOfProject) {
          moveTo(move, move.folderId)
        } else {
          own = withMove([], own, move, { ...move, to: null }).items
        }
        return null
      }
      case 'create_folder': {
        const { id, name, parentId } = args as NewFolder
        const created = { ...folder('ec9', name), id, parentId }
        folders = [...folders, created]
        return created
      }
      case 'change_folder': {
        const { id, name } = args as FolderChange
        const before = folders.find((folder) => folder.id === id)!
        const changed = { ...before, name, revision: 2 }
        folders = folders.map((f) => (f === before ? changed : f))
        return changed
      }
      case 'move_folder': {
        const move = args as FolderMove
        moveTo(move, move.parentId)
        return null
      }
      case 'sort_folder':
        sorted.push((args as FolderSort).id)
        return null
      case 'change_item': {
        const { id, details, revision } = args as ItemChange
        const { title } = details
        items = items.map((i) => (i.id === id ? { ...i, title } : i))
        const next = { revision: revision + 1, ...dates }
        return { id, projectId: project.id, folderId: null, details, ...next }
      }
      case 'delete_folder': {
        const { id } = args as FolderDeletion
        const { parentId } = folders.find((folder) => folder.id === id)!
        folders = folders.filter((folder) => folder.id !== id).map((f) => (f.parentId === id ? { ...f, parentId } : f))
        items = items.map((i) => (i.folderId === id ? { ...i, folderId: parentId } : i))
        return null
      }
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const main = () => within(screen.getByRole('main'))

const contents = () => within(screen.getByRole('treegrid'))

/** The rows of the contents, each as its level and its name. */
const rows = () =>
  contents()
    .getAllByRole('row')
    .map((row) => `${row.getAttribute('aria-level')} ${row.textContent}`)

const row = (name: string) => contents().getByRole('row', { name })

const choose = async (name: string) => user.click(await screen.findByRole('menuitem', { name }))

/** The items of the menu that is open, each with its keys. */
const actions = menuNames

const actionsOf = (name: string) => user.click(contents().getByRole('button', { name: `Actions for ${name}` }))

/** Where something can be moved to, in the dialog that asks. */
const places = () => screen.getAllByRole('option').map(({ textContent }) => textContent)

const enter = async () => {
  render(<App />)
  await screen.findByRole('textbox', { name: 'Write something down' })
}

const showProject = async () => {
  await enter()
  // The page lists them once they are read.
  await main().findByRole('listbox', { name: 'Projects' })
  await user.click(screen.getByRole('button', { name: 'Choose a project' }))
  await choose('Checkout speed')
  await contents().findByRole('row', { name: 'Payments' })
}

describe('the contents', () => {
  it("should have the person's folders and items, and none of Strander's own by kind", async () => {
    await showProject()
    expect(rows()).toEqual(['1 Overview', '1 Payments', '1 Research', '1 Under 400 ms'])

    await user.click(row('Payments'))
    await user.click(row('API'))

    expect(rows()).toEqual(['1 Overview', '1 Payments', '2 API', '3 Errors', '1 Research', '1 Under 400 ms'])
    const { violations } = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations.map(({ id }) => id)).toEqual([])
  })

  it('should open the folders of the item on screen, and keep them for the next launch', async () => {
    await showProject()
    await user.click(main().getByRole('button', { name: /Errors/ }))
    await waitFor(() => expect(rows()).toContain('3 Errors'))
    expect(row('Errors').getAttribute('aria-selected')).toBe('true')
    const path = screen.getByRole('contentinfo').textContent
    expect(path).toContain('Payments›API›Errors')

    // The person can fold it all the same.
    await user.click(row('Payments'))
    expect(rows()).not.toContain('3 Errors')
    await user.click(row('Research'))

    expect(JSON.parse(localStorage.getItem(`open-folders-${project.id}`)!)).toEqual([id('ec2'), id('ec3'), 'scratches'])
  })

  it('should show one kind with the folders that lead to it, and all again', async () => {
    await showProject()
    await user.click(screen.getByRole('radio', { name: 'Documents' }))
    expect(rows()).toEqual(['1 Overview', '1 Payments', '2 API', '3 Errors', '1 Research', '2 Raft in one page'])

    await user.click(screen.getByRole('radio', { name: 'Canvases' }))
    expect(rows()).toEqual(['1 Overview', '1 Under 400 ms'])

    await user.click(screen.getByRole('radio', { name: 'All' }))
    expect(rows()).toHaveLength(4)
  })

  it('should keep scratches in a list of their own, without a folder to go to', async () => {
    await enter()
    await waitFor(() => expect(rows()).toEqual(['1 Today', '1 Scratches', '2 scratch1']))

    await actionsOf('scratch1')

    expect(actions()).toEqual([
      'Open',
      'Open on the other side⇧↩',
      'Scratch',
      'Rename…⇧F6',
      'Duplicate⌘D',
      'Pin to Home',
      'Delete…⌘⌫'
    ])
  })

  it('should say why the folders cannot be read, and try again', async () => {
    failures.list_folders = 'records.damaged'
    await enter()
    const panel = within(screen.getByRole('region', { name: 'Home' }))
    await panel.findByRole('alert')
    failures = {}

    await user.click(panel.getByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(panel.queryByRole('alert')).toBeNull())
  })
})

describe('a folder', () => {
  it('should be created in another one, which opens', async () => {
    await showProject()
    await actionsOf('Research')
    await choose('New')
    await choose('Folder')
    await user.keyboard('Papers{Enter}')

    await waitFor(() => expect(rows()).toContain('2 Papers'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should need a name, and keep it when it is refused', async () => {
    await showProject()
    await user.click(screen.getByRole('button', { name: 'New' }))
    await choose('Folder')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Give the folder a name.')).toBeTruthy()

    failures.create_folder = 'folder.name-taken'
    await user.keyboard('Payments{Enter}')

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('There is a folder with that name')
    const field = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Name'
    })
    expect(field.value).toBe('Payments')
  })

  it('should be renamed', async () => {
    await showProject()
    await actionsOf('Research')
    await choose('Rename…')
    await user.clear(screen.getByRole('textbox', { name: 'Name' }))
    await user.keyboard('Reading{Enter}')

    await waitFor(() => expect(rows()).toContain('1 Reading'))
  })

  it('should be deleted after a question, and leave what was in it', async () => {
    await showProject()
    await actionsOf('Research')
    await choose('Delete…')
    const question = within(screen.getByRole('dialog'))
    question.getByText(/What is in it moves to the top level/)
    await user.click(question.getByRole('button', { name: 'Delete folder' }))

    await waitFor(() => expect(rows()).toContain('1 Raft in one page'))
    expect(rows()).not.toContain('1 Research')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('should get a new document, which is then on screen', async () => {
    await showProject()
    await actionsOf('Payments')
    await choose('New')
    await choose('Document')
    screen.getByRole('heading', { name: 'New document in “Payments”' })
    await user.keyboard('Timeouts{Enter}')

    await waitFor(() => expect(rows()).toContain('2 Timeouts'))
  })

  it('should offer at once what can be created in it', async () => {
    await showProject()

    await user.click(contents().getByRole('button', { name: 'New in Payments' }))

    expect(actions()).toEqual(['Document', 'Canvas', 'Tour', 'Page from HTML file…', 'Folder'])
    await choose('Document')
    screen.getByRole('heading', { name: 'New document in “Payments”' })
  })
})

describe('contents with nothing in them', () => {
  it('should offer what can be created', async () => {
    folders = []
    items = []
    await enter()
    await main().findByRole('listbox', { name: 'Projects' })
    await user.click(screen.getByRole('button', { name: 'Choose a project' }))
    await choose('Checkout speed')
    await screen.findByText('Nothing written yet')

    await user.click(screen.getByRole('button', { name: 'New item' }))
    await choose('Document')

    screen.getByRole('heading', { name: /^New document/ })
  })

  it('should offer it in Home too', async () => {
    own = []
    await enter()
    const home = within(await screen.findByRole('region', { name: 'Home' }))
    await home.findByText('Nothing written yet')

    await user.click(home.getByRole('button', { name: 'New item' }))

    expect(actions()).toEqual(expect.arrayContaining(['Document', 'Folder', 'Reminder']))
  })
})

describe('a move', () => {
  it('should be made to a folder that is found by typing', async () => {
    await showProject()
    await actionsOf('Under 400 ms')
    await choose('Move to…')
    await user.keyboard('api')
    await waitFor(() => expect(places()).toEqual(['Checkout speed / Payments / API']))
    expect(screen.queryByText(/It leaves/)).toBeNull()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(items.find(({ id: one }) => one === id('eb1'))!.folderId).toBe(id('ec2')))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('should offer a folder neither itself nor what is in it', async () => {
    await showProject()
    await actionsOf('Payments')
    await choose('Move to…')

    await waitFor(() =>
      expect(places()).toEqual(['Home', 'CSCheckout speedIt is here', 'Research', 'ACAcme', 'Handbook'])
    )
    const { violations } = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations.map(({ id }) => id)).toEqual([])
  })

  it('should lead to another workspace, say what that means, and take what is open along', async () => {
    await showProject()
    await user.click(row('Research'))
    await user.click(await contents().findByRole('row', { name: /^Raft/ }))
    await main().findByRole('textbox', { name: 'Name' })
    await actionsOf('Research')
    await choose('Move to…')
    await user.click(await screen.findByRole('option', { name: 'Handbook' }))

    expect(
      screen.getByText(
        /^It leaves Home and belongs to Acme then\. The AI apps you allowed can see it there\. Its links to what stays behind are removed\.$/
      )
    ).toBeTruthy()
    expect(left).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Move to Handbook' }))

    await waitFor(() => expect(rows()).not.toContain('1 Research'))
    expect(left).toEqual([
      {
        ...{ workspaceId: workspace.id, projectId: project.id, id: id('ec3') },
        to: { workspaceId: acme.id, projectId: null, folderId: id('ec8') }
      }
    ])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      within(screen.getByRole('navigation', { name: 'Tabs' })).queryByRole('button', { name: 'Raft in one page' })
    ).toBeNull()
  })

  it('should stay, with the reason, when it cannot leave', async () => {
    await showProject()
    failures.move_elsewhere = 'folder.name-taken'
    await actionsOf('Research')
    await choose('Move to…')
    await user.keyboard('handbook{Enter}')

    const dialog = within(screen.getByRole('dialog'))
    expect((await dialog.findByRole('alert')).textContent).toContain('There is a folder with that name')
  })

  it('should go back and say why when it is refused', async () => {
    await showProject()
    failures.move_folder = 'folder.name-taken'
    await actionsOf('Research')
    await choose('Move to…')
    await user.keyboard('api{Enter}')

    await waitFor(() => main().getByRole('alert'))
    await waitFor(() => expect(rows()).toContain('1 Research'))
  })

  it('should be made with the keys, from the row', async () => {
    await showProject()
    act(() => row('Overview').focus())
    await user.keyboard('{End}{ArrowRight}')
    expect(document.activeElement).toBe(contents().getByRole('button', { name: 'Drag Under 400 ms' }))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Drop on/))
    const target = document.activeElement!.getAttribute('aria-label')!
    await user.keyboard('{Enter}')

    const { id: to } = folders.find(({ name }) => target.endsWith(name))!
    await waitFor(() => expect(items.find(({ id: one }) => one === id('eb1'))!.folderId).toBe(to))
  })
})

describe('the order', () => {
  it('should be changed with the keys, to a spot between two rows', async () => {
    await showProject()
    act(() => row('Overview').focus())
    await user.keyboard('{End}{ArrowRight}{Enter}')
    const target = () => document.activeElement?.getAttribute('aria-label')
    await waitFor(() => expect(target()).toMatch(/^(Drop on|Insert)/))
    for (let press = 0; press < 9 && !/^Insert.*Payments/.test(target()!); press++) {
      await user.keyboard('{ArrowDown}')
    }
    expect(target()).toMatch(/^Insert.*Payments/)
    await user.keyboard('{Enter}')

    await waitFor(() => expect(rows().slice(0, 3)).toEqual(['1 Overview', '1 Under 400 ms', '1 Payments']))
    expect(items[0].folderId).toBeNull()
  })

  it('should be by name when the person asks for it', async () => {
    await showProject()
    await actionsOf('Payments')
    await choose('Sort by name')
    fireEvent.contextMenu(row('Overview'))
    await choose('Sort by name')

    await waitFor(() => expect(sorted).toEqual([id('ec1'), null]))
  })
})

describe('the menu of a row', () => {
  it('should open with the right button on the row, and on the space under the rows', async () => {
    await showProject()
    expect(fireEvent.contextMenu(row('Under 400 ms'))).toBe(false)
    await screen.findByRole('menu', { name: 'Actions for Under 400 ms' })
    expect(actions()).toEqual([
      'Open',
      'Open on the other side⇧↩',
      'New',
      'Rename…⇧F6',
      'Duplicate⌘D',
      'Move to…',
      'Pin to the project’s home',
      'Pin to Home',
      'Delete…⌘⌫'
    ])
    await user.keyboard('{Escape}')
    // The press of the right button opened nothing.
    expect(row('Overview').getAttribute('aria-selected')).toBe('true')

    fireEvent.contextMenu(screen.getByRole('treegrid').parentElement!)
    await screen.findByRole('menu', { name: 'Contents' })
    expect(actions()).toEqual(['New', 'Sort by name', 'Expand all', 'Collapse all'])
  })

  it('should rename an item, also by its keys', async () => {
    await showProject()
    act(() => row('Under 400 ms').focus())
    await user.keyboard('{Shift>}{F6}{/Shift}')
    await screen.findByRole('textbox', { name: 'Name' })
    // The name it has is selected, so that typing replaces it.
    await user.keyboard('Under 300 ms{Enter}')

    await waitFor(() => expect(rows()).toContain('1 Under 300 ms'))
  })

  it('should duplicate an item under a name of its own, and show it', async () => {
    await showProject()
    await actionsOf('Under 400 ms')
    await choose('Duplicate')

    await waitFor(() => expect(rows()).toContain('1 Under 400 ms copy'))
    await waitFor(() => expect(row('Under 400 ms copy').getAttribute('aria-selected')).toBe('true'))
  })

  it('should ask before it deletes an item', async () => {
    await showProject()
    act(() => row('Under 400 ms').focus())
    await user.keyboard('{Meta>}{Backspace}{/Meta}')

    const question = await screen.findByRole('dialog')
    expect(question.textContent).toContain('Under 400 ms')
  })
})

describe('the controls of the contents', () => {
  const press = (name: string) => user.click(screen.getByRole('button', { name }))

  it('should open and fold every folder', async () => {
    await showProject()
    await press('Expand all')
    expect(rows()).toEqual([
      '1 Overview',
      '1 Payments',
      '2 API',
      '3 Errors',
      '1 Research',
      '2 Raft in one page',
      '1 Under 400 ms'
    ])

    await press('Collapse all')
    expect(rows()).toHaveLength(4)
  })

  it('should show the open item again, whatever is folded or left out', async () => {
    await showProject()
    const show = 'Show the open item'
    expect(screen.getByRole('button', { name: show }).hasAttribute('disabled')).toBe(true)
    await user.click(main().getByRole('button', { name: /Errors/ }))
    await waitFor(() => expect(rows()).toContain('3 Errors'))
    await press('Collapse all')
    await user.click(screen.getByRole('radio', { name: 'Canvases' }))

    await press(show)

    await waitFor(() => expect(rows()).toContain('3 Errors'))
  })

  it('should never offer a new project beside what is in one', async () => {
    await showProject()
    await press('New')
    expect(actions()).toEqual([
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

describe("the web page's own menu", () => {
  const isKept = (target: Element) => fireEvent.contextMenu(target, { clientX: 5, clientY: 5 })

  it('should never open, but where text is written or selected', async () => {
    await showProject()
    expect(isKept(screen.getByRole('main'))).toBe(false)
    expect(isKept(screen.getByRole('contentinfo'))).toBe(false)

    const heading = main().getByRole('heading', { level: 1 })
    const rects = [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList
    Range.prototype.getClientRects = () => rects
    getSelection()!.selectAllChildren(heading)
    expect(isKept(heading)).toBe(true)
    // Beside the words that are selected it would have "Reload" in it.
    expect(fireEvent.contextMenu(heading, { clientX: 50, clientY: 5 })).toBe(false)
    getSelection()!.removeAllRanges()

    await user.click(screen.getByRole('button', { name: 'New' }))
    await choose('Folder')
    expect(isKept(screen.getByRole('textbox', { name: 'Name' }))).toBe(true)
  })
})

it('should refuse everything that is dropped from outside', async () => {
  await enter()
  const drop = (types: string[]) => {
    const target = screen.getByRole('main')
    const event = createEvent.dragOver(target)
    const dataTransfer = { types, dropEffect: 'copy' }
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    fireEvent(target, event)
    return [event.defaultPrevented, dataTransfer.dropEffect]
  }

  expect(drop(['Files'])).toEqual([true, 'none'])
  expect(drop(['text/uri-list', 'text/plain'])).toEqual([true, 'none'])
  expect(drop(['strander-row'])).toEqual([false, 'copy'])
})
