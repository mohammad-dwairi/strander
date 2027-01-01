import { mockIPC } from '@tauri-apps/api/mocks'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { AppsOfLinkedFile } from '@ipc/types/apps-of-linked-file'
import type { ChosenFolder } from '@ipc/types/chosen-folder'
import type { CodeEntry } from '@ipc/types/code-entry'
import type { CodeEntryName } from '@ipc/types/code-entry-name'
import type { CodeEntryPlace } from '@ipc/types/code-entry-place'
import type { CodeFileChange } from '@ipc/types/code-file-change'
import type { CodeFilePlaces } from '@ipc/types/code-file-places'
import type { CodeFileRead } from '@ipc/types/code-file-read'
import type { CodeFolders } from '@ipc/types/code-folders'
import type { CodeSearch } from '@ipc/types/code-search'
import type { ItemChange } from '@ipc/types/item-change'
import type { LinkedEntryTo } from '@ipc/types/linked-entry-to'
import type { LinkedFileFacts } from '@ipc/types/linked-file-facts'
import type { LinkedFileForApp } from '@ipc/types/linked-file-for-app'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import type { NewCodeEntry } from '@ipc/types/new-code-entry'

const dates = { createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:00:00Z' }

const id = (last: string) => `0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8${last}`

const workspace = { id: id('ea1'), revision: 1, name: 'Personal', initials: null, isPersonal: true, ...dates }

const project = {
  id: id('e01'),
  workspaceId: workspace.id,
  revision: 1,
  colour: 'teal',
  details: { name: 'Checkout speed', description: '' },
  ...dates
}

const offers = { id: id('e11'), projectId: project.id, folderId: null, place: 1, revision: 1, ...dates }

const RESEARCH = id('f01')

const INVOICES = id('f02')

const folderAt = (id: string, folder: string): LinkedFolder => ({ id, folder, createdAt: dates.createdAt })

/** What is linked, the folder that the person chooses next and whether it has Git, and the codebases. */
let linked: LinkedFolder[]

let chosen: { readonly folder: string; readonly hasGit?: boolean } | null

let codebases: unknown[]

/** The files by the ids of their linked folders and their ways. */
let files: Record<string, string>

/** What the one document of the project says, and what was saved of it. */
let text: string

let saved: string | undefined

/** The files that were opened in an app, and whether that one takes them. */
let opened: string[]

let isTaken: boolean

/** What stood in the last one of them then. */
let written: string | undefined

/** The linked folder whose disk is not there. */
let ejected: string | undefined

/** Whether nothing can be known of a file for now. */
let isLost: boolean

/** The files of which the apps were asked for. */
let appsAsked: string[]

/** When every file was changed, as the disk says it. */
let changedAt: string

/** The names of the commands that asked Git for something. */
let gitAsked: string[]

const isAt = (one: string, path: string) => one === path || one.startsWith(`${path}/`)

const entriesOf = (folder: string): CodeEntry[] => {
  const names = Object.keys(files)
    .filter((path) => path.startsWith(`${folder}/`))
    .map((path) => path.slice(folder.length + 1).split('/'))
  return [...new Set(names.map(([name]) => name))].filter(Boolean).map((name) => ({
    name,
    isFolder: names.some((steps) => steps[0] === name && steps.length > 1),
    isPackage: false
  }))
}

const refuse = (code: string) => {
  throw { kind: 'user', code, message: '' }
}

const wayOf = (codebase: { readonly id: string }, path: string) => (path ? `${codebase.id}/${path}` : codebase.id)

/** Puts what is at a way at another one too, and takes it from the first when it moves. */
const put = (from: string, to: string, isMoved: boolean) => {
  if (Object.keys(files).some((one) => isAt(one, to))) {
    refuse('code.exists')
  }
  for (const [one, text] of Object.entries(files).filter(([one]) => isAt(one, from))) {
    if (isMoved) {
      delete files[one]
    }
    files[to + one.slice(from.length)] = text
  }
  return null
}

const linkedAs = (id: string) => {
  const folder = folderAt(id, chosen!.folder)
  linked = [...linked, folder]
  return folder
}

beforeEach(() => {
  localStorage.clear()
  linked = [folderAt(RESEARCH, '/Users/someone/Documents/Research'), folderAt(INVOICES, '/Users/someone/Invoices')]
  chosen = { folder: '/Users/someone/Travel' }
  codebases = []
  files = {
    [`${RESEARCH}/Contracts/bank.txt`]: 'A contract\n',
    [`${RESEARCH}/notes.txt`]: 'Ask the bank\n',
    [`${INVOICES}/2026/december.txt`]: '12\n'
  }
  text = ''
  saved = undefined
  gitAsked = []
  opened = []
  isTaken = true
  ejected = undefined
  isLost = false
  appsAsked = []
  changedAt = dates.createdAt
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'list_folders':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_apps':
        return []
      case 'list_items':
        return [{ ...offers, kind: 'document', title: 'Offers', linked: [] }]
      case 'read_item':
        return { ...offers, details: { title: 'Offers', content: { kind: 'document', text, screens: 'headings' } } }
      case 'change_item': {
        const { details } = args as ItemChange
        saved = details.content.kind === 'document' ? details.content.text : undefined
        return { ...offers, revision: 2, details }
      }
      case 'check_code_files': {
        const { codebase, paths } = args as CodeFilePlaces
        return paths.map((path) => wayOf(codebase, path) in files)
      }
      case 'find_code_files': {
        const { codebase, sought } = args as CodeSearch
        if (codebase.id === ejected) {
          refuse('code.not-found')
        }
        const start = `${codebase.id}/`
        const ways = Object.keys(files).flatMap((one) => (one.startsWith(start) ? one.slice(start.length) : []))
        return {
          files: ways.filter((path) => path.includes(sought)).map((path) => ({ path, marks: [] })),
          isCut: false
        }
      }
      case 'find_records': {
        const none = { records: [], isCut: false }
        return { projects: none, items: none, tickets: none }
      }
      case 'read_git_state':
      case 'read_committed_file':
        gitAsked.push(command)
        return null
      case 'list_codebases':
        return codebases
      case 'list_linked_folders':
        return linked
      case 'link_folder': {
        if (!chosen) {
          return null
        }
        return (
          chosen.hasGit
            ? { is: 'has-git', name: 'shop' }
            : { is: 'linked', folder: linkedAs((args as LinkedFolderOfProject).id) }
        ) satisfies ChosenFolder
      }
      case 'link_chosen_folder':
        return linkedAs((args as LinkedFolderOfProject).id)
      case 'link_chosen_codebase': {
        const codebase = {
          ...folderAt((args as LinkedFolderOfProject).id, chosen!.folder),
          readsWorktrees: false,
          pullRequestsOf: null
        }
        codebases = [codebase]
        return codebase
      }
      case 'unlink_folder':
        linked = linked.filter((one) => one.id !== (args as LinkedFolderOfProject).id)
        return null
      case 'list_code_folders': {
        const { codebase, folders } = args as CodeFolders
        return ['', ...folders]
          .filter((path, at, all) => all.indexOf(path) === at)
          .map((path) => ({
            path,
            entries: entriesOf(wayOf(codebase, path)),
            isCut: false
          }))
      }
      case 'create_code_entry': {
        const { codebase, path, isFolder } = args as NewCodeEntry
        files[wayOf(codebase, path) + (isFolder ? '/' : '')] = ''
        return null
      }
      case 'rename_code_entry': {
        const { codebase, path, name } = args as CodeEntryName
        const from = wayOf(codebase, path)
        return put(from, from.slice(0, from.lastIndexOf('/') + 1) + name, true)
      }
      case 'delete_code_entry': {
        const { codebase, path } = args as CodeEntryPlace
        files = Object.fromEntries(Object.entries(files).filter(([one]) => !isAt(one, wayOf(codebase, path))))
        return null
      }
      case 'move_linked_entry':
      case 'copy_linked_entry': {
        const { project, from, path, to, into } = args as LinkedEntryTo
        const name = path.slice(path.lastIndexOf('/') + 1)
        const isMoved = command === 'move_linked_entry'
        const next = (into && `${into}/`) + (isMoved || from !== to ? name : name.replace('.txt', ' copy.txt'))
        put(wayOf({ ...project, id: from }, path), wayOf({ ...project, id: to }, next), isMoved)
        return next
      }
      case 'read_code_file': {
        const { codebase, path, known } = args as CodeFileRead
        const text = files[wayOf(codebase, path)]
        if (text === undefined) {
          refuse('code.not-found')
        }
        if (path.endsWith('.pdf')) {
          refuse('code.no-text')
        }
        if (path.endsWith('.log')) {
          refuse('code.too-large')
        }
        return text === known ? null : { text, stamp: text, canWrite: true }
      }
      case 'write_code_file': {
        const { codebase, path, text } = args as CodeFileChange
        files[wayOf(codebase, path)] = text
        return text
      }
      case 'read_linked_image': {
        const { folder, path } = args as LinkedFilePlace
        const text = files[wayOf(folder, path)]
        return text === 'broken' ? refuse('code.no-image') : [...new TextEncoder().encode(text)]
      }
      case 'look_at_linked_file':
        if (isLost) {
          refuse('code.not-found')
        }
        return { size: 1_200_000, changedAt } satisfies LinkedFileFacts
      case 'list_apps_of_linked_file':
        appsAsked.push((args as LinkedFilePlace).path)
        return {
          app: { id: 'com.apple.Preview', name: 'Preview' },
          apps: [
            { id: 'com.apple.Preview', name: 'Preview' },
            { id: 'com.adobe.Reader', name: 'Reader' }
          ]
        } satisfies AppsOfLinkedFile
      case 'open_linked_file': {
        const { folder, path, app } = args as LinkedFileForApp
        opened.push(`${path} in ${app}`)
        written = files[wayOf(folder, path)]
        return isTaken ? null : refuse('code.no-app')
      }
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const panel = () => within(screen.getByRole('region', { name: 'Linked folders' }))

const row = (name: string) => panel().findByRole('row', { name })

const tabs = () => within(screen.getByRole('navigation', { name: 'Tabs' }))

/** Where the file on screen is, as the page says it. */
const path = () => screen.getByRole('group', { name: 'Path of the file' }).textContent

const openProject = async () => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
}

/** Opens the project and its linked folders. */
const open = async () => {
  await openProject()
  await user.click(await screen.findByRole('button', { name: 'Linked folders' }))
}

const choose = async (name: string, item: string | RegExp) => {
  await user.pointer({ keys: '[MouseRight]', target: await row(name) })
  await user.click(await screen.findByRole('menuitem', { name: item }))
}

const confirm = async (dialog: RegExp, button: string) => {
  const asked = await screen.findByRole('dialog', { name: dialog })
  await user.click(within(asked).getByRole('button', { name: button }))
}

const openFile = async (name: string) => {
  await user.click(await row(name))
  return screen.findByRole('article', { name })
}

describe('linked folders', () => {
  it('should have all of them in one tree, and no Git in it', async () => {
    await open()

    expect((await row('Research')).getAttribute('aria-level')).toBe('1')
    expect((await row('Invoices')).getAttribute('aria-level')).toBe('1')
    expect((await row('notes.txt')).getAttribute('aria-level')).toBe('2')

    await openFile('notes.txt')
    expect(await screen.findByRole('textbox', { name: 'notes.txt' })).toBeTruthy()
    // There are two linked folders, so the tab says which it is of.
    expect(tabs().getByRole('button', { name: 'notes.txt · Research' })).toBeTruthy()
    expect(path()).toBe('Research›notes.txt')
    expect(gitAsked).toEqual([])
  })

  it('should link the folder that the person chooses, from the menu of what is new', async () => {
    linked = []
    await openProject()
    await user.click(await screen.findByRole('button', { name: 'New' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Linked folder…' }))
    await confirm(/Link a folder/, 'Choose folder')

    expect(await row('Travel')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each([
    ['Link as a codebase', 'Code'],
    ['Link as a folder', 'Linked folders']
  ])('should ask about a folder with Git, and %s', async (button, region) => {
    linked = []
    chosen = { folder: '/Users/someone/shop', hasGit: true }
    await open()
    await panel().findByText('No folder linked')
    await user.click(panel().getAllByRole('button', { name: 'Link a folder' })[0])
    await confirm(/Link a folder/, 'Choose folder')
    await confirm(/Link “shop” as a codebase instead\?/, button)

    expect(await within(await screen.findByRole('region', { name: region })).findByText('shop')).toBeTruthy()
    expect([linked.length, codebases.length]).toEqual(region === 'Code' ? [0, 1] : [1, 0])
  })

  it('should say that nothing is linked, without an entry for anyone who leaves', async () => {
    linked = []
    chosen = null
    await open()
    expect(await panel().findByText('No folder linked')).toBeTruthy()
    await user.click(panel().getAllByRole('button', { name: 'Link a folder' })[0])
    await confirm(/Link a folder/, 'Choose folder')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(linked).toEqual([])
  })

  it('should unlink one and close its files, which stay on the disk', async () => {
    await open()
    await openFile('notes.txt')
    await choose('Research', 'Unlink “Research”…')
    await confirm(/Unlink “Research”\?/, 'Unlink folder')

    await waitFor(() => expect(panel().queryByRole('row', { name: 'Research' })).toBeNull())
    expect(tabs().queryByRole('button', { name: /^notes\.txt/ })).toBeNull()
    expect(files[`${RESEARCH}/notes.txt`]).toBe('Ask the bank\n')
  })

  it('should create a file in the folder of the row, and open it', async () => {
    await open()
    await choose('Contracts', 'New file…')
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'lease.txt')
    await user.click(screen.getByRole('button', { name: 'Create file' }))

    expect((await row('lease.txt')).getAttribute('aria-level')).toBe('3')
    expect(await screen.findByRole('article', { name: 'lease.txt' })).toBeTruthy()
    expect(files).toHaveProperty([`${RESEARCH}/Contracts/lease.txt`])
  })

  it('should move a file to another linked folder, and go along with its tab', async () => {
    await open()
    await openFile('notes.txt')
    await choose('notes.txt', 'Move to…')
    const dialog = within(await screen.findByRole('dialog', { name: 'Move “notes.txt” to' }))
    // It is there already.
    await user.click(await dialog.findByRole('row', { name: 'Research' }))
    await user.click(dialog.getByRole('button', { name: 'Move' }))
    expect(dialog.getByRole('alert').textContent).toBe('Choose the folder first.')
    await user.click(await dialog.findByRole('row', { name: '2026' }))
    await user.click(dialog.getByRole('button', { name: 'Move' }))

    await waitFor(() => expect(files).toHaveProperty([`${INVOICES}/2026/notes.txt`]))
    expect(files).not.toHaveProperty([`${RESEARCH}/notes.txt`])
    await waitFor(() => expect(path()).toBe('Invoices›2026›notes.txt'))
    expect((await row('notes.txt')).getAttribute('aria-level')).toBe('3')
  })

  it('should drag a file into another linked folder, also with the keys', async () => {
    await open()
    ;(await row('notes.txt')).focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Drag notes.txt')
    await user.keyboard('{Enter}')
    const target = () => document.activeElement?.getAttribute('aria-label')
    await waitFor(() => expect(target()).toMatch(/^Drop on/))
    const seen = [target()]
    for (let press = 0; press < 9 && target() !== 'Drop on Invoices'; press++) {
      await user.keyboard('{ArrowDown}')
      seen.push(target())
    }
    // It is in the first of the two already, and a file takes nothing.
    expect(seen).not.toContain('Drop on Research')
    await user.keyboard('{Enter}')

    await waitFor(() => expect(files).toHaveProperty([`${INVOICES}/notes.txt`]))
    expect(files).not.toHaveProperty([`${RESEARCH}/notes.txt`])
  })

  it('should say why a file did not move', async () => {
    files[`${INVOICES}/notes.txt`] = 'Another one'
    await open()
    await waitFor(() => expect(panel().getAllByRole('row', { name: 'notes.txt' })).toHaveLength(2))
    await user.pointer({ keys: '[MouseRight]', target: panel().getAllByRole('row', { name: 'notes.txt' })[0] })
    await user.click(await screen.findByRole('menuitem', { name: 'Move to…' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Move “notes.txt” to' }))
    await user.click(await dialog.findByRole('row', { name: 'Invoices' }))
    await user.click(dialog.getByRole('button', { name: 'Move' }))

    expect((await panel().findByRole('alert')).textContent).toContain(
      'There is a “notes.txt” in that folder already, so this one was not moved.'
    )
    await user.click(panel().getByRole('button', { name: 'Dismiss' }))
    expect(panel().queryByRole('alert')).toBeNull()
  })

  it('should copy and paste by keys and by the menu', async () => {
    await open()
    await openFile('notes.txt')
    ;(await row('notes.txt')).focus()
    await user.keyboard('{Meta>}cv{/Meta}')
    expect(await row('notes copy.txt')).toBeTruthy()

    await choose('Invoices', 'Paste')
    await waitFor(() => expect(files).toHaveProperty([`${INVOICES}/notes.txt`]))
    expect(files).toHaveProperty([`${RESEARCH}/notes.txt`])
  })

  it('should rename a folder with the files that are open in it, and move it to the Trash', async () => {
    await open()
    await user.click(await row('Contracts'))
    await openFile('bank.txt')
    await choose('Contracts', 'Rename…')
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.type(name, 'Signed')
    await user.click(screen.getByRole('button', { name: 'Rename folder' }))
    await waitFor(() => expect(path()).toBe('Research›Signed›bank.txt'))

    await choose('Signed', 'Delete…')
    await confirm(/Move “Signed” to the Trash\?/, 'Move to Trash')
    await waitFor(() => expect(panel().queryByRole('row', { name: 'Signed' })).toBeNull())
    expect(screen.queryByRole('article', { name: 'bank.txt' })).toBeNull()
  })

  it('should offer neither to rename nor to delete a linked folder itself', async () => {
    await open()
    await user.pointer({ keys: '[MouseRight]', target: await row('Research') })
    const names = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)

    expect(names).toEqual(['New file…', 'New folder…', 'Paste⌘V', 'Unlink “Research”…'])
    await user.keyboard('{Escape}')
    ;(await row('Research')).focus()
    await user.keyboard('{Meta>}{Backspace}{/Meta}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('should have no problem of accessibility', async () => {
    await open()
    await row('notes.txt')
    const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations).toEqual([])
  })
})

describe('files that are no text', () => {
  beforeEach(() => {
    files = {
      [`${RESEARCH}/a.png`]: 'first',
      [`${RESEARCH}/b.JPG`]: 'second',
      [`${RESEARCH}/c.gif`]: 'broken',
      [`${RESEARCH}/contract.pdf`]: '%PDF'
    }
    vi.stubGlobal('createImageBitmap', async (blob: Blob) => ({
      width: 1600,
      height: blob.size * 200,
      close: () => {}
    }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    return () => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })

  const button = (name: string | RegExp) => screen.findByRole('button', { name })

  it('should show an image, and the next one in its place', async () => {
    await open()
    await openFile('a.png')
    expect((await screen.findByRole('img', { name: 'a.png' })).style.width).toBe('1600px')
    await waitFor(() => expect(path()).toBe('Research›a.png1,600 × 1,000, 1.2 MB'))
    expect(screen.getByText('1 of 3 images')).toBeTruthy()

    await user.click(await button('Zoom in'))
    expect(screen.getByRole('img', { name: 'a.png' }).style.width).toBe('2000px')
    await user.click(await button('Next image'))
    // The person can go on with the same press.
    expect(document.activeElement).toBe(await button('Next image'))
    await waitFor(() => expect(path()).toBe('Research›b.JPG1,600 × 1,200, 1.2 MB'))
    expect(screen.getByRole('img', { name: 'b.JPG' }).style.width).toBe('1600px')
    expect(tabs().queryByRole('button', { name: /^a\.png/ })).toBeNull()

    await user.click(await button('Next image'))
    expect(await screen.findByText(/Strander doesn’t show files like this one/)).toBeTruthy()
  })

  it('should open a file in its own app, or in another one, from its page and from the menu', async () => {
    await open()
    await openFile('contract.pdf')
    expect(await screen.findByText('Strander doesn’t show PDFs. This one opens in its own app.')).toBeTruthy()
    expect(path()).toBe('Research›contract.pdf1.2 MB')
    await user.click(await button('Open in Preview'))
    await user.click(await button('Open with'))
    await user.click(await screen.findByRole('menuitem', { name: 'Reader' }))
    await choose('a.png', 'Open in Preview')

    expect(opened).toEqual([
      'contract.pdf in com.apple.Preview',
      'contract.pdf in com.adobe.Reader',
      'a.png in com.apple.Preview'
    ])
  })

  it('should fit an image into the room again after one that cannot be shown', async () => {
    // The room of an element that is not on the page is nothing.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        timer?: ReturnType<typeof setInterval>
        constructor(readonly tell: (entries: readonly never[]) => void) {}
        observe(element: HTMLElement) {
          const size = (length: number) => () => (element.isConnected ? length : 0)
          Object.defineProperty(element, 'offsetWidth', { configurable: true, get: size(848) })
          Object.defineProperty(element, 'offsetHeight', { configurable: true, get: size(5000) })
          this.timer = setInterval(() => this.tell([]), 10)
        }
        unobserve() {}
        disconnect() {
          clearInterval(this.timer)
        }
      }
    )
    await open()
    await openFile('a.png')
    const isFitted = (name: string) =>
      waitFor(() => expect(screen.getByRole('img', { name }).style.width).toBe('800px'))
    await isFitted('a.png')
    await openFile('c.gif')
    await screen.findByText(/Strander doesn’t show/)
    await openFile('b.JPG')
    await isFitted('b.JPG')
  })

  it('should read an image again once another app changed it', async () => {
    await open()
    await openFile('a.png')
    await waitFor(() => expect(path()).toContain('1,600 × 1,000'))
    files[`${RESEARCH}/a.png`] = 'cropped'
    changedAt = '2026-12-02T08:00:00Z'

    await waitFor(() => expect(path()).toContain('1,600 × 1,400'), { timeout: 4000 })
  })

  it('should save what is typed before another app gets the file, and say when a text is too long', async () => {
    files[`${RESEARCH}/notes.txt`] = 'one'
    files[`${RESEARCH}/server.log`] = 'long'
    await open()
    await openFile('notes.txt')
    const text = await screen.findByRole('textbox', { name: 'notes.txt' })
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(paste, { clipboardData: { getData: () => 'typed ' } })
    fireEvent(text, paste)
    await choose('notes.txt', 'Open in Preview')
    await waitFor(() => expect(written).toBe('typed one'))

    await openFile('server.log')
    expect(await screen.findByText(/larger than 2 MB/)).toBeTruthy()
  })

  it('should say that an app did not open a file where the person asked for it', async () => {
    isTaken = false
    await open()
    const article = await openFile('contract.pdf')
    await user.click(await button('Open in Preview'))
    const says = /This app did not open the file/
    expect(await screen.findByText(says)).toBeTruthy()
    expect(panel().queryByText(says)).toBeNull()
    await user.click(await button('Dismiss'))
    expect(screen.queryByText(says)).toBeNull()

    await choose('contract.pdf', 'Open in Preview')
    expect(await panel().findByText(says)).toBeTruthy()
    const { violations } = await axe.run(article, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations).toEqual([])
  })
})

describe('a document that leads to a linked folder', () => {
  beforeEach(() => {
    files[`${RESEARCH}/plans/room 1.png`] = 'first'
    files[`${RESEARCH}/contract.pdf`] = '%PDF'
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1600, height: 1000, close: () => {} }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    // Nothing is laid out here, so nothing is at the pointer. The editor asks for it.
    document.elementFromPoint = () => null
    return () => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })

  const openDocument = async () => {
    await openProject()
    await user.click((await screen.findAllByText('Offers')).find((one) => one.closest('[role=row]'))!)
    return screen.findByRole('textbox', { name: 'Text' })
  }

  const part = async (name: string) => within(await screen.findByRole('region', { name }))

  it('should show an image, and open its tab', async () => {
    text = '[The room](strander://code/Research/plans/room%201.png)'
    await openDocument()
    const image = await part('room 1.png')
    await waitFor(() => expect(image.getByRole('img', { name: 'room 1.png' }).hidden).toBe(false))
    await user.click(image.getByRole('button', { name: 'room 1.png' }))

    await screen.findByRole('article', { name: 'room 1.png' })
    expect(tabs().getByRole('button', { name: /^room 1\.png/ })).toBeTruthy()
    expect(opened).toEqual([])
    expect(gitAsked).toEqual([])
  })

  it('should show the start of a text, and of any other file its name alone', async () => {
    text = '[notes](strander://code/Research/notes.txt)\n\n[contract](strander://code/Research/contract.pdf)'
    await openDocument()
    await (await part('notes.txt')).findByText('Ask the bank')
    const pdf = await part('contract.pdf')
    await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull())
    expect(pdf.queryByText(/text/)).toBeNull()
    await user.click(pdf.getByRole('button', { name: 'contract.pdf' }))

    expect(await screen.findByRole('button', { name: 'Open in Preview' })).toBeTruthy()
    expect(opened).toEqual([])
  })

  it('should say that an image cannot be shown, that a file is gone, and that a folder is not linked', async () => {
    files[`${RESEARCH}/c.gif`] = 'broken'
    text = ['Research/c.gif', 'Research/old.txt', 'Travel/a.txt']
      .map((file) => `[${file}](strander://code/${file})`)
      .join('\n\n')
    await openDocument()

    expect(await screen.findByText('The file is gone.')).toBeTruthy()
    expect(await screen.findByText('Travel is not linked to this project.')).toBeTruthy()
    const image = await part('c.gif')
    await waitFor(() => expect(image.queryByRole('img', { name: 'c.gif' })).toBeNull())
  })

  it('should take the file from the folder that has it when two have one name', async () => {
    codebases = [
      { ...folderAt(id('f03'), '/Users/someone/code/Research'), readsWorktrees: false, pullRequestsOf: null }
    ]
    files[`${id('f03')}/logo.png`] = 'no text'
    files[`${INVOICES}/may.log`] = 'long'
    linked = [...linked, folderAt(id('f04'), '/Volumes/Old/Invoices')]
    text = '[room](strander://code/Research/plans/room%201.png)\n\n[may](strander://code/Invoices/may.log)'
    await openDocument()

    await (await part('room 1.png')).findByRole('img', { name: 'room 1.png' })
    const may = await part('may.log')
    await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull())
    expect(may.queryByText(/larger|exist/)).toBeNull()
  })

  it('should draw an image again once it can be read again', async () => {
    const draws = vi.spyOn(globalThis, 'createImageBitmap')
    text = '[room](strander://code/Research/plans/room%201.png)'
    await openDocument()
    const room = await part('room 1.png')
    await waitFor(() => expect(room.getByRole('img', { name: 'room 1.png' }).hidden).toBe(false))
    const before = draws.mock.calls.length
    isLost = true
    await waitFor(() => expect(room.queryByRole('img', { name: 'room 1.png' })).toBeNull(), { timeout: 7000 })
    isLost = false
    await room.findByRole('img', { name: 'room 1.png' }, { timeout: 7000 })

    await waitFor(() => expect(draws.mock.calls.length).toBeGreaterThan(before))
    expect(appsAsked).toEqual([])
  }, 20_000)

  it('should find the files of linked folders for a link, also when another one is not there', async () => {
    ejected = INVOICES
    await user.click(await openDocument())
    await user.keyboard('/link')
    await user.click(await screen.findByRole('option', { name: /^Link/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Link to' })
    fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'room' } })
    await user.click(await within(dialog).findByRole('menuitem', { name: /room 1\.png/ }))

    await waitFor(() => expect(saved).toBe('[room 1.png](strander://code/Research/plans/room%201.png)'))
  })
})
