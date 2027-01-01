import { EditorView } from '@codemirror/view'
import { mockIPC } from '@tauri-apps/api/mocks'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '@app/start/app'
import { chooseTheme } from '@components/appearance/appearance'
import type { Item } from '@ipc/types/item'
import type { ItemChange } from '@ipc/types/item-change'
import type { ItemDetails } from '@ipc/types/item-details'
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

const item = {
  projectId: project.id,
  folderId: null,
  place: 1,
  revision: 3,
  ...dates
}

const page = { ...item, id: id('e11') }

const notes = { ...item, id: id('e12'), place: 2 }

const HTML = '<h1>Under 400 ms</h1>\n<p class="lead">Measured.</p>'

let html = HTML

const asked: [string, unknown][] = []

const address = (theme: string) =>
  `page://localhost/${workspace.id}/${project.id}/${page.id}?theme=${theme}&project=teal&revision=3`

/** What the core does when the person makes a page of a file. */
let onImport: (args: unknown) => unknown

/** What the core does when a page is saved. */
let onSave: (change: ItemChange) => unknown

/** What was made or saved, which is read from then on. */
let imported: Item | undefined

/** How often the core does not run a page. */
let refusedRuns = 0

beforeEach(() => {
  localStorage.clear()
  imported = undefined
  html = HTML
  asked.length = 0
  act(() => chooseTheme('dark'))
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    switch (command) {
      case 'list_workspaces':
        return [workspace]
      case 'import_page':
        return onImport(args)
      case 'change_item':
        return onSave(args as ItemChange)
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'list_items':
        return [
          { ...page, kind: 'page', title: 'Load times', linked: [] },
          { ...notes, kind: 'document', title: 'Notes', linked: [] }
        ]
      case 'look_up_record':
        return {
          id: page.id,
          title: 'Load times',
          projectId: project.id,
          excerpt: null,
          what: { type: 'item', kind: 'page' }
        }
      case 'read_item':
        if (imported?.id === (args as ItemOfPlace).id) {
          return imported
        }
        return (args as ItemOfPlace).id === page.id
          ? {
              ...page,
              details: {
                title: 'Load times',
                content: { kind: 'page', html }
              }
            }
          : {
              ...notes,
              details: {
                title: 'Notes',
                content: {
                  kind: 'document',
                  text: `[Load times](strander://item/${page.id})`,
                  screens: 'headings'
                }
              }
            }
      case 'read_git_state':
        return null
      case 'run_page':
        if (refusedRuns-- > 0) {
          throw { kind: 'internal', code: 'internal', message: '' }
        }
        asked.push([command, args])
        return null
      case 'place_page':
      case 'stop_page':
        asked.push([command, args])
        return null
      case 'list_folders':
      case 'list_recent_items':
      case 'list_pinned_notes':
      case 'list_questions':
      case 'list_pins':
      case 'list_reminders':
      case 'list_apps':
      case 'list_linked_folders':
      case 'list_codebases':
      case 'list_trackers':
        return []
      default:
        return undefined
    }
  })
})

const user = userEvent.setup()

const open = async (name: string) => {
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click((await screen.findAllByText(name)).find((one) => one.closest('[role=row]'))!)
}

describe('a page of HTML', () => {
  it('should be drawn in a sealed frame, in the theme of the app and the colour of its project', async () => {
    await open('Load times')

    const frame = await screen.findByTitle<HTMLIFrameElement>('Load times')
    expect(frame.getAttribute('sandbox')).toBe('')
    expect(frame.getAttribute('src')).toBe(address('dark'))
    expect(screen.queryByText('Under 400 ms')).toBeNull()

    act(() => chooseTheme('light'))
    expect(frame.getAttribute('src')).toBe(address('light'))
  })

  it('should show its file when the person asks, and hide it again', async () => {
    await open('Load times')
    await screen.findByTitle('Load times')
    const choose = async (name: string) => {
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name }))
    }

    await choose('Show file')
    expect(await screen.findByText(/class/)).toBeTruthy()
    expect(screen.queryByTitle('Load times')).toBeNull()

    await choose('Hide file')
    await screen.findByTitle('Load times')

    await choose('Show file')
    await user.click(await screen.findByRole('button', { name: 'Show page' }))
    await screen.findByTitle('Load times')
  })

  it('should be shown in the other theme alone, until the person presses again', async () => {
    await open('Load times')
    const frame = await screen.findByTitle<HTMLIFrameElement>('Load times')

    await user.click(screen.getByRole('button', { name: 'Show in light' }))
    expect(frame.getAttribute('src')).toBe(address('light'))
    expect(document.documentElement.dataset.theme).not.toBe('light')

    await user.click(screen.getByRole('button', { name: 'Show in dark' }))
    expect(frame.getAttribute('src')).toBe(address('dark'))
  })

  it('should be written as its file, which saves itself and is drawn anew', async () => {
    const changes: ItemChange[] = []
    onSave = (change) => {
      changes.push(change)
      if (change.revision === 4) {
        throw { kind: 'user', code: 'arguments.invalid', message: '' }
      }
      const { id, details, revision } = change
      return (imported = {
        ...page,
        id,
        details,
        revision: revision + 1
      })
    }
    const choose = async (name: string) => {
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name }))
    }
    const write = async (insert: string) => {
      const view = EditorView.findFromDOM(await screen.findByRole('textbox', { name: 'page.html' }))!
      act(() => view.dispatch({ changes: { from: view.state.doc.length, insert } }))
      return view
    }
    await open('Load times')
    await screen.findByTitle('Load times')

    await choose('Show file')
    expect((await write('')).state.doc.toString()).toBe(HTML)
    expect((await write('\n<p>Twice</p>\n')).state.readOnly).toBe(false)
    // What is typed last is saved when the person leaves it, and need not wait.
    await choose('Hide file')
    const frame = await screen.findByTitle('Load times')
    await waitFor(() => expect(frame.getAttribute('src')).toContain('revision=4'))
    expect(changes).toEqual([
      {
        workspaceId: workspace.id,
        projectId: project.id,
        id: page.id,
        revision: 3,
        details: {
          title: 'Load times',
          content: { kind: 'page', html: `${HTML}\n<p>Twice</p>` }
        }
      }
    ])

    // One that is too long is named as such, and stays to be made shorter.
    await choose('Show file')
    const view = await write('a'.repeat(300_000))
    await screen.findByText(/300,000 characters at most/)
    expect(view.state.doc.length).toBeGreaterThan(300_000)
  })

  it('should be made of a file that the person chooses, in the folder of the menu, and open', async () => {
    let answer: 'nothing' | 'refused' | 'page' = 'nothing'
    const chosen: unknown[] = []
    const made = { ...page, id: id('e13'), place: 3, revision: 1 }
    const details: ItemDetails = {
      title: 'Price list',
      content: { kind: 'page', html: '<p>4</p>' }
    }
    onImport = (args) => {
      chosen.push(args)
      if (answer === 'refused') {
        throw { kind: 'user', code: 'page.no-text', message: '' }
      }
      if (answer === 'nothing') {
        return null
      }
      imported = { ...made, details }
      return imported
    }
    const press = async () => {
      await user.click(screen.getByRole('button', { name: 'New' }))
      await user.click(
        await screen.findByRole('menuitem', {
          name: 'Page from HTML file…'
        })
      )
    }
    await open('Notes')

    // Whoever closes the dialog stays where they are.
    await press()
    await waitFor(() => expect(chosen).toHaveLength(1))
    expect(chosen[0]).toEqual({
      workspaceId: workspace.id,
      projectId: project.id,
      id: expect.any(String),
      folderId: null
    })
    expect(screen.queryByRole('button', { name: 'Close Price list' })).toBeNull()

    answer = 'refused'
    await press()
    await screen.findByText(/no text that Strander can read/)

    answer = 'page'
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByTitle('Price list')
    expect(chosen).toHaveLength(3)
    expect(screen.queryByText(/no text that Strander can read/)).toBeNull()
  })

  it('should run its code only while the person wants it, and never what has none', async () => {
    await open('Load times')
    await screen.findByTitle('Load times')
    expect(screen.queryByRole('button', { name: 'Run' })).toBeNull()
    cleanup()

    html = '<p id=a>1</p><script>a.textContent = 2</script>'
    await open('Load times')
    const run = await screen.findByRole('button', { name: 'Run' })
    expect(asked).toEqual([])
    await user.click(run)
    await waitFor(() => expect(asked.length).toBeGreaterThan(1))
    expect(asked[0]).toEqual([
      'run_page',
      {
        workspaceId: workspace.id,
        projectId: project.id,
        id: page.id,
        revision: 3,
        isLight: false,
        project: 'teal',
        place: { x: 0, y: 0, width: 0, height: 0 }
      }
    ])
    // Nothing is laid out here, so it looks as if something were above the page.
    expect(asked[1]).toEqual(['place_page', { place: null }])

    await user.click(screen.getByRole('button', { name: 'Stop' }))
    await waitFor(() => expect(asked.at(-1)).toEqual(['stop_page', {}]))
    await user.click(screen.getByRole('button', { name: 'Run' }))
    // Whoever has written in the file says anew that it may run.
    await waitFor(() => expect(asked.at(-1)![0]).toBe('place_page'))
    for (const name of ['Show file', 'Hide file']) {
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name }))
    }
    await waitFor(() => expect(asked.at(-1)).toEqual(['stop_page', {}]))
    await user.click(await screen.findByRole('button', { name: 'Run' }))
    await waitFor(() => expect(asked.at(-1)![0]).toBe('place_page'))
    await user.click(screen.getByRole('button', { name: 'Close Load times' }))
    await waitFor(() => expect(asked.at(-1)).toEqual(['stop_page', {}]))
  })

  it('should say why its code could not run, and try again', async () => {
    html = '<p>1</p><script>1</script>'
    await open('Load times')
    refusedRuns = 1

    await user.click(await screen.findByRole('button', { name: 'Run' }))

    expect((await screen.findByRole('alert')).textContent).toContain('The page could not run')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('button', { name: 'Stop' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should be a picture in a document, which opens it', async () => {
    await open('Notes')
    const part = await screen.findByRole('region', { name: 'Load times' })
    const frame = await within(part).findByTitle('Load times')
    expect(frame.getAttribute('sandbox')).toBe('')
    expect(frame.closest('[inert]')).toBeTruthy()

    await user.click(within(part).getByRole('button', { name: 'Load times' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close Load times' })).toBeTruthy())
  })
})
