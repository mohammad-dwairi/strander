import { EditorView } from '@codemirror/view'
import { mockIPC } from '@tauri-apps/api/mocks'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Branch } from '@ipc/types/branch'
import type { CodeFileChange } from '@ipc/types/code-file-change'
import type { CodeFileRead } from '@ipc/types/code-file-read'
import type { CodeFolders } from '@ipc/types/code-folders'
import type { Commit } from '@ipc/types/commit'
import type { CommitOfCodebase } from '@ipc/types/commit-of-codebase'
import type { CommitsOfCodebase } from '@ipc/types/commits-of-codebase'
import type { CommittedFile } from '@ipc/types/committed-file'
import type { FileOfCommit } from '@ipc/types/file-of-commit'
import type { FileOfWorktree } from '@ipc/types/file-of-worktree'
import type { GitState } from '@ipc/types/git-state'
import type { Worktree } from '@ipc/types/worktree'
import type { WorktreeAccess } from '@ipc/types/worktree-access'
import type { WorktreeOfCodebase } from '@ipc/types/worktree-of-codebase'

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

const codebase = {
  id: id('ee0'),
  folder: '/Users/someone/shop',
  createdAt: dates.createdAt,
  readsWorktrees: false,
  pullRequestsOf: null
}

const HASH = '4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8'

const OTHER = '9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b'

const commit = (id: string, subject: string): Commit => ({
  id,
  subject,
  parents: [],
  author: 'Ada',
  authoredAt: '2026-12-01T08:00:00Z',
  labels: []
})

const worktree = (id: string, folder: string, branch: string): Worktree => ({
  id,
  folder,
  branch,
  commit: commit(HASH, 'Ask <b>once</b>'),
  isLinked: false,
  isLocked: false,
  isGone: false
})

const worktrees: Worktree[] = [
  { ...worktree('aa', codebase.folder, 'main'), isLinked: true },
  {
    ...worktree('bb', '/tmp/of an agent', 'faster'),
    isLocked: true
  },
  { ...worktree('cc', '/tmp/old', ''), branch: null, isGone: true }
]

const entry = (name: string) => ({ name, isFolder: false, isPackage: false })

const folders: Record<string, ReturnType<typeof entry>[]> = {
  '': [{ ...entry('dist'), isFolder: true }, { ...entry('src'), isFolder: true }, entry('README.md')],
  dist: [entry('main.js')],
  src: [entry('main.rs'), entry('cart.rs')]
}

/** What the core says next, how it fails at what, and what it was asked to do. */
let state: GitState | null

let branches: Branch[]

let commits: Commit[]

let readsWorktrees: boolean

/** The worktrees that were read, and the files in them. */
let read: string[]

/** What the list of commits was asked for. */
let listed: Omit<CommitsOfCodebase, 'codebase'>[]

let failing: Record<string, { code: string; details?: unknown }>

/** The commits as which a file was blamed. */
let blamed: string[]

/** The text of the file on the disk. */
let text: string

let asked: [command: string, args: Record<string, unknown>][]

const committing = [
  'commit_files',
  'rollback_files',
  'switch_branch',
  'create_branch',
  'fetch_commits',
  'pull_commits',
  'push_commits'
]

beforeEach(() => {
  // The day of a date is told without its year only in that year.
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9), toFake: ['Date'] })
  localStorage.clear()
  state = {
    head: '1f3a5b7c9d',
    branch: 'main',
    upstream: 'origin/main',
    ahead: 2,
    behind: 0,
    changes: [
      { path: 'old.rs', kind: 'removed' },
      { path: 'src/cart.rs', kind: 'untracked' },
      { path: 'src/main.rs', kind: 'modified' }
    ],
    isCut: false,
    ignored: ['dist'],
    isHalfDone: false
  }
  branches = [
    { name: 'main', isRemote: false, isHere: true, head: HASH },
    { name: 'faster', isRemote: false, isHere: true, head: HASH },
    { name: 'origin/main', isRemote: true, isHere: true, head: HASH },
    { name: 'origin/other', isRemote: true, isHere: false, head: HASH }
  ]
  commits = [
    {
      ...commit(HASH, 'Ask <b>once</b>'),
      labels: [
        { kind: 'branch', name: 'main' },
        { kind: 'tag', name: 'v1' }
      ]
    },
    commit(OTHER, 'First')
  ]
  listed = []
  readsWorktrees = false
  text = 'fn main() {\n  ask();\n}\n'
  read = []
  blamed = []
  failing = {}
  asked = []
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    if (failing[command]) {
      throw { kind: 'user', message: 'It failed.', ...failing[command] }
    }
    if (committing.includes(command)) {
      asked.push([command, args as Record<string, unknown>])
      if (command === 'commit_files') {
        state = { ...state!, changes: [] }
      }
      return null
    }
    switch (command) {
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'list_linked_folders':
        return []
      case 'list_codebases':
        return [{ ...codebase, readsWorktrees }]
      case 'list_code_folders':
        return (args as CodeFolders).folders.map((path) => ({
          path,
          entries: folders[path] ?? [],
          isCut: false
        }))
      case 'read_code_file': {
        const { known } = args as CodeFileRead
        return known === text ? null : { text, stamp: text, canWrite: true }
      }
      case 'write_code_file': {
        const change = args as CodeFileChange
        if (change.stamp !== text) {
          throw { kind: 'user', code: 'code.changed' }
        }
        return (text = change.text)
      }
      case 'read_blame':
        blamed.push((args as FileOfCommit).commit)
        return {
          commits: [
            {
              id: HASH,
              author: 'Ada',
              authoredAt: '2026-12-01T08:00:00Z',
              subject: 'Ask <b>once</b>'
            }
          ],
          parts: [{ commit: 0, from: 1, count: 2 }]
        }
      case 'read_git_state':
        return state
      case 'read_committed_file':
        return (args as CommittedFile).path === 'src/cart.rs' ? null : 'fn main() {\n}\n'
      case 'list_branches':
        return branches
      case 'list_commits': {
        const { branch, find, author, skip } = args as CommitsOfCodebase
        listed.push({ branch, find, author, skip })
        const found = commits.filter(
          (commit) => commit.subject.includes(find ?? '') && commit.author.includes(author ?? '')
        )
        return {
          commits: found.slice(skip, skip + 2),
          next: found.length > skip + 2 ? skip + 2 : null
        }
      }
      case 'read_commit': {
        const { commit: id } = args as CommitOfCodebase
        return {
          commit: commits.find((commit) => commit.id === id),
          message: 'Ask <b>once</b>\n\nNot twice.',
          changes: [
            { path: 'old.rs', kind: 'removed' },
            { path: 'src/main.rs', kind: 'modified' }
          ],
          isCut: false
        }
      }
      case 'read_commit_file':
        return {
          before: 'fn main() {\n}\n',
          after: 'fn main() {\n  ask();\n}\n'
        }
      case 'list_worktrees':
        return worktrees
      case 'allow_worktrees':
        readsWorktrees = (args as WorktreeAccess).isAllowed
        return { ...codebase, readsWorktrees }
      case 'read_worktree':
        read.push((args as WorktreeOfCodebase).worktree)
        return state
      case 'read_worktree_file': {
        const { worktree, path } = args as FileOfWorktree
        read.push(`${worktree.worktree} ${path}`)
        return { before: 'fn main() {\n}\n', after: '// <b>agent</b>\n' }
      }
      case 'read_notifications':
      case 'watch_agents':
        return new Promise(() => {})
      case 'read_pulse':
        return { days: [], projects: [], sprints: [], late: [], lateCount: 0, places: [], lastFinished: [] }
      default:
        return []
    }
  })
})

afterEach(() => void vi.useRealTimers())

const user = userEvent.setup()

const panel = (name: string) => within(screen.getByRole('region', { name }))

const button = (name: string | RegExp) => screen.findByRole('button', { name })

const open = async (name: 'Code' | 'Commit' | 'Git') => {
  const view = render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click(await button(name))
  return view
}

describe('Git in a codebase', () => {
  it('should colour what was changed and count it', async () => {
    await open('Code')

    const counts = await button(/1 added/)
    expect(counts.textContent).toBe('1 added1 modified1 deleted')
    const name = panel('Code').getByText('src')
    expect(name.dataset.change).toBe('modified')
    expect(panel('Code').getByText('README.md').dataset.change).toBeUndefined()
    await user.click(panel('Code').getByText('dist'))
    await user.click(await panel('Code').findByText('main.js'))
    await screen.findByRole('article', { name: 'main.js' })
    // In the tree and in its tab.
    const names = screen.getAllByText('main.js')
    expect(names.filter(({ dataset }) => dataset.change === 'ignored')).toHaveLength(2)
    expect(panel('Code').getByText('dist').dataset.change).toBe('ignored')

    await user.click(counts)
    expect(await screen.findByRole('region', { name: 'Commit' })).toBeTruthy()
  })

  it('should show nothing of Git in a codebase without it', async () => {
    state = null
    await open('Code')
    await panel('Code').findByRole('row', { name: 'src' })

    expect(screen.queryByRole('button', { name: 'Commit' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Branch/ })).toBeNull()
  })

  it('should commit the chosen files with the message, and leave new ones out until they are chosen', async () => {
    const { container } = await open('Commit')
    const commit = await panel('Commit').findByRole('button', {
      name: 'Commit'
    })
    expect((commit as HTMLButtonElement).disabled).toBe(true)
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations).toEqual([])

    await user.click(screen.getByRole('checkbox', { name: 'Commit src/cart.rs' }))
    await user.click(screen.getByRole('checkbox', { name: 'Commit old.rs' }))
    await user.type(screen.getByRole('textbox', { name: 'Commit message' }), 'Ask once')
    await user.keyboard('{Meta>}{Enter}{/Meta}')

    await screen.findByText('Nothing to commit')
    expect(asked).toEqual([
      [
        'commit_files',
        {
          codebase: {
            workspaceId: workspace.id,
            projectId: project.id,
            id: codebase.id
          },
          message: 'Ask once',
          paths: ['src/cart.rs', 'src/main.rs']
        }
      ]
    ])
    // Nothing is there to be said of it until a file is changed again.
    expect(screen.queryByRole('textbox', { name: 'Commit message' })).toBeNull()
    state = { ...state!, changes: [{ path: 'new.rs', kind: 'modified' }] }
    const message = await screen.findByRole<HTMLTextAreaElement>(
      'textbox',
      { name: 'Commit message' },
      { timeout: 4000 }
    )
    expect(message.value).toBe('')
  })

  it('should show what another program changes while only the commit is on screen', async () => {
    await open('Commit')
    await panel('Commit').findByText('cart.rs')
    state = { ...state!, changes: [{ path: 'new.rs', kind: 'modified' }] }
    expect(await panel('Commit').findByText('new.rs', {}, { timeout: 4000 })).toBeTruthy()
  })

  it('should push after the commit, and say why that failed', async () => {
    failing.push_commits = { code: 'git.behind' }
    await open('Commit')
    await user.type(await screen.findByRole('textbox', { name: 'Commit message' }), 'Ask once')
    await user.click(await button('Commit and push'))

    expect((await screen.findByRole('alert')).textContent).toContain('origin has newer commits')
    expect(asked.map(([command]) => command)).toEqual(['commit_files'])
    await user.click(await button('Not now'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should keep the message and show what a hook said when it refuses the commit', async () => {
    failing.commit_files = {
      code: 'git.refused',
      details: { said: '<b>no tabs</b>' }
    }
    await open('Commit')
    const message = await screen.findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Commit message'
    })
    await user.type(message, 'Tabs')
    await user.click(panel('Commit').getByRole('button', { name: 'Commit' }))

    expect((await screen.findByLabelText('What Git said')).textContent).toBe('<b>no tabs</b>')
    expect(message.value).toBe('Tabs')
  })

  it('should choose a file with the space bar and show what changed in it with Return', async () => {
    await open('Commit')
    const box = await screen.findByRole<HTMLInputElement>('checkbox', {
      name: 'Commit src/main.rs'
    })
    const row = panel('Commit').getByRole('row', { name: 'src/main.rs' })
    await user.click(screen.getByRole('checkbox', { name: 'Commit all: Changes' }))
    expect(box.checked).toBe(false)
    await user.click(panel('Commit').getByText('old.rs'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(row)
    await user.keyboard(' ')
    expect(box.checked).toBe(true)
    await user.keyboard('{Enter}')

    const page = await screen.findByRole('article', {
      name: 'Changes in main.rs'
    })
    await waitFor(() => expect(page.textContent).toContain('ask();'))
    const sides = within(page).getAllByRole('textbox')
    expect(sides.map((side) => side.getAttribute('aria-label'))).toEqual(['main.rs, HEAD', 'main.rs, Working tree'])
    expect(sides[0].textContent).not.toContain('ask();')
    await user.click(await button('Open the file'))
    expect(await screen.findByRole('article', { name: 'main.rs' })).toBeTruthy()
    await waitFor(() => expect(document.querySelector('[data-change=added].cm-change')).toBeTruthy())
  })

  it('should have the files below their group, which can be folded', async () => {
    await open('Commit')
    const rows = () =>
      panel('Commit')
        .getAllByRole('row')
        .map((row) => [row.getAttribute('aria-label'), row.getAttribute('aria-level')])
    await panel('Commit').findByRole('row', { name: 'Changes' })
    expect(rows()).toEqual([
      ['Changes', '1'],
      ['old.rs', '2'],
      ['src/main.rs', '2'],
      ['Unversioned Files', '1'],
      ['src/cart.rs', '2']
    ])
    await user.click(panel('Commit').getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Collapse all' }))
    expect(rows()).toHaveLength(2)
    await user.click(panel('Commit').getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Expand all' }))
    expect(rows()).toHaveLength(5)
  })

  it('should roll back what is selected, but no unversioned file, once the person has confirmed it', async () => {
    await open('Commit')
    const rollback = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Rollback'
    })
    expect(rollback.disabled).toBe(true)
    await user.click(panel('Commit').getByText('cart.rs'))
    expect(rollback.disabled).toBe(true)
    await user.keyboard('{Control>}a{/Control}{Alt>}{Meta>}z{/Meta}{/Alt}')

    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'old.rsDeleted',
      'main.rssrcModified'
    ])
    expect(dialog.getByText(/This can’t be undone\./)).toBeTruthy()
    expect(asked).toEqual([])
    await user.click(dialog.getByRole('button', { name: 'Rollback 2 files' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(asked).toMatchObject([['rollback_files', { paths: ['old.rs', 'src/main.rs'] }]])
  })

  it('should show the diff with a double click, and then that of the file that is selected', async () => {
    await open('Commit')
    await user.click(await panel('Commit').findByText('main.rs'))
    expect(screen.queryByRole('article', { name: /Changes in/ })).toBeNull()
    await user.dblClick(panel('Commit').getByText('main.rs'))
    expect(await screen.findByRole('article', { name: 'Changes in main.rs' })).toBeTruthy()
    await user.click(panel('Commit').getByText('cart.rs'))
    expect(await screen.findByRole('article', { name: 'Changes in cart.rs' })).toBeTruthy()
  })

  it('should put one change back from the diff, and take that back', async () => {
    await open('Commit')
    await user.dblClick(await panel('Commit').findByText('main.rs'))
    const before = text

    await user.click(await button('Rollback of these lines'))

    await waitFor(() => expect(text).toBe('fn main() {\n}\n'))
    await screen.findByText('This file has no uncommitted changes.')
    await user.click(await button('Undo rollback'))
    await waitFor(() => expect(text).toBe(before))
    expect(await button('Rollback of these lines')).toBeTruthy()
    expect(asked).toEqual([])
  })

  it('should offer no rollback in a file that is not in the last commit', async () => {
    await open('Commit')
    await user.dblClick(await panel('Commit').findByText('cart.rs'))

    await screen.findByRole('article', { name: 'Changes in cart.rs' })
    await screen.findByLabelText('cart.rs, Working tree')
    expect(screen.queryByRole('button', { name: 'Rollback of these lines' })).toBeNull()
  })

  it('should show who wrote the lines of a file, and the commit of one', async () => {
    state!.head = HASH
    await open('Code')
    await user.click(panel('Code').getByText('src'))
    await user.click(await panel('Code').findByText('main.rs'))
    await screen.findByRole('article', { name: 'main.rs' })
    expect(blamed).toEqual([])

    await user.click(await button('More'))
    await user.click(await screen.findByRole('menuitem', { name: 'Show blame' }))

    const names = await screen.findAllByText('Ada')
    expect(names).toHaveLength(2)
    expect(names[0].parentElement!.title).toContain('Ask <b>once</b>\n4f1c2ab')
    expect(blamed).toEqual([HASH])
    await user.click(await button('More'))
    await user.click(await screen.findByRole('menuitem', { name: 'Hide blame' }))
    expect(screen.queryByText('Ada')).toBeNull()
  })

  /** Opens the menu of the text at the cursor by the keys, and names what is in it. */
  const menuOf = async (label: string, line: number) => {
    const editor = await screen.findByRole('textbox', { name: label })
    const view = EditorView.findFromDOM(editor)!
    const { from, to } = view.state.doc.line(line)
    act(() => {
      view.focus()
      view.dispatch({ selection: { anchor: from, head: to } })
    })
    fireEvent.keyDown(editor, { key: 'F10', shiftKey: true })
    const menu = await screen.findByRole('menu', { name: 'Code' })
    return within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.querySelector('[slot=label]')!.textContent)
  }

  it('should have its own menu on the code, with what applies to the line', async () => {
    await open('Code')
    await user.click(panel('Code').getByText('src'))
    await user.click(await panel('Code').findByText('main.rs'))
    await waitFor(() => expect(document.querySelector('.cm-change')).toBeTruthy())
    const always = ['Cut', 'Copy', 'Paste', 'Find in file', 'Copy link to this line', 'New tour with these lines']

    expect(await menuOf('main.rs', 1)).toEqual([...always, 'Show blame'])
    await user.keyboard('{Escape}')
    expect(await menuOf('main.rs', 2)).toEqual([...always, 'Rollback', 'Show diff', 'Show blame'])

    await user.click(screen.getByRole('menuitem', { name: 'Rollback' }))
    await user.keyboard('{Meta>}s{/Meta}')
    await waitFor(() => expect(text).toBe('fn main() {\n}\n'))
  })

  it('should copy a link to lines, with the commit only where that has them', async () => {
    let copied = ''
    document.execCommand = () => {
      const event = new Event('copy', { bubbles: true })
      const setData = (_: string, text: string) => (copied = text)
      Object.assign(event, { clipboardData: { setData } })
      return document.dispatchEvent(event)
    }
    await open('Code')
    await user.click(panel('Code').getByText('src'))
    await user.click(await panel('Code').findByText('main.rs'))
    await waitFor(() => expect(document.querySelector('.cm-change')).toBeTruthy())
    const copy = async (name: string) => {
      await user.click(screen.getByRole('menuitem', { name }))
      return copied
    }

    await menuOf('main.rs', 2)
    expect(await copy('Copy link to this line')).toMatch(/^\[main\.rs\]\(strander:\/\/code\/[^/]+\/src\/main\.rs#L2\)$/)
    await menuOf('main.rs', 2)
    await user.click(screen.getByRole('menuitem', { name: 'Rollback' }))
    await menuOf('main.rs', 1)
    expect(await copy('Copy link to this line')).toContain(`main.rs?at=${state!.head}#L1)`)
  })

  it('should have that menu on both sides of a diff, where nothing can be written', async () => {
    await open('Commit')
    await user.dblClick(await panel('Commit').findByText('main.rs'))

    expect(await menuOf('main.rs, HEAD', 1)).toEqual(['Copy', 'Find in file'])
    await user.keyboard('{Escape}')
    expect(await menuOf('main.rs, Working tree', 2)).toEqual(['Copy', 'Find in file', 'Rollback'])
    await user.click(screen.getByRole('menuitem', { name: 'Rollback' }))
    await waitFor(() => expect(text).toBe('fn main() {\n}\n'))
  })

  it('should switch the branch, find one among all and start another', async () => {
    await open('Code')
    await user.click(await button('Branch main'))
    await user.click(await screen.findByRole('menuitem', { name: 'faster' }))
    await user.click(await button('Branch main'))
    await user.click(await screen.findByRole('menuitem', { name: 'All branches…' }))
    await user.keyboard('oth')
    await user.click(await screen.findByRole('menuitem', { name: 'origin/other' }))
    await user.click(await button('Branch main'))
    await user.click(await screen.findByRole('menuitem', { name: 'New branch…' }))
    await user.keyboard('ask once{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(asked.map(([command, { name }]) => [command, name])).toEqual([
      ['switch_branch', 'faster'],
      ['switch_branch', 'origin/other'],
      ['create_branch', 'ask-once']
    ])
  })

  it('should ask how to put both sides together when a pull cannot tell', async () => {
    failing.pull_commits = { code: 'git.diverged' }
    await open('Code')
    await user.click(await button('Branch main'))
    await user.click(await screen.findByRole('menuitem', { name: /^Pull/ }))
    const rebase = await button('Rebase')
    failing = {}
    await user.click(rebase)

    await waitFor(() => expect(asked).toHaveLength(1))
    expect(asked[0]).toMatchObject(['pull_commits', { kind: 'rebase' }])
    await user.click(await button('Push 2 commits to origin/main'))
    await waitFor(() => expect(asked).toHaveLength(2))
  })

  it('should offer the one thing that is right to do with the branch, and say what came of it', async () => {
    const isOffered = async (change: Partial<GitState>, name: string | null) => {
      state = { ...state!, upstream: 'origin/main', ahead: 0, behind: 0, ...change }
      localStorage.clear()
      const { unmount } = await open('Commit')
      await screen.findByRole('button', { name: 'Branch main' })
      const offered = panel('Commit')
        .queryAllByRole('button', { name: /^(Pull|Push|Fetch)/ })
        .map((one) => one.getAttribute('aria-label') ?? one.textContent)
      expect(offered).toEqual([name])
      unmount()
    }
    await isOffered({ ahead: 2 }, 'Push 2 commits to origin/main')
    await isOffered({ behind: 1 }, 'Pull 1 commit from origin/main')
    await isOffered({ ahead: 2, behind: 1 }, 'Pull and push 2 commits to origin/main')
    await isOffered({ upstream: null }, 'Push')
    await isOffered({}, 'Fetch')

    localStorage.clear()
    state = { ...state!, ahead: 2 }
    await open('Commit')
    await user.click(await button(/^Push/))
    expect(await screen.findByText('Pushed 2 commits')).toBeTruthy()
    await user.click(await button('Dismiss'))
    expect(screen.queryByText('Pushed 2 commits')).toBeNull()
    state = { ...state, ahead: 0 }
    await user.click(await button('Branch main'))
    await user.click(await screen.findByRole('menuitem', { name: /^Push/ }))
    expect(await screen.findByText('Nothing to push')).toBeTruthy()
  })

  it('should pull before it pushes, and push nothing when the pull stops at a merge conflict', async () => {
    state = { ...state!, behind: 3 }
    failing.pull_commits = {
      code: 'git.conflict',
      details: { files: ['src/main.rs'], said: 'CONFLICT <b>in</b> src/main.rs' }
    }
    await open('Commit')
    await user.click(await button(/^Pull and push/))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('The pull stopped: a merge conflict')
    expect(alert.textContent).toContain('main.rs was changed on both sides. Your files are as they were.')
    expect(asked).toEqual([])
    expect(screen.queryByLabelText('What Git said')).toBeNull()
    await user.click(await button('Show what Git said'))
    expect(screen.getByLabelText('What Git said').textContent).toBe('CONFLICT <b>in</b> src/main.rs')

    // What is asked in between does not lose the push.
    failing.pull_commits = { code: 'git.diverged' }
    await user.click(await button(/^Pull and push/))
    const merge = await button('Merge')
    expect(asked).toEqual([])
    failing = {}
    await user.click(merge)
    await waitFor(() => expect(asked.map(([command]) => command)).toEqual(['pull_commits', 'push_commits']))
    expect(asked[0][1]).toMatchObject({ kind: 'merge' })
  })

  it('should count many files that are rolled back, and list them by their folders', async () => {
    const changes = Array.from({ length: 100 }, (_, at) => ({
      path: `${at < 60 ? 'src/cart' : 'tests'}/file-${at}.rs`,
      kind: at % 10 === 0 ? ('removed' as const) : ('modified' as const)
    }))
    state = { ...state!, changes }
    await open('Commit')
    await user.click(await panel('Commit').findByText('Changes'))
    await user.click(await button('Rollback'))

    const dialog = within(await screen.findByRole('dialog', { name: 'Rollback 100 files?' }))
    expect(dialog.getByText('90 modified')).toBeTruthy()
    expect(dialog.getByText('10 deleted')).toBeTruthy()
    const names = () => dialog.getAllByRole('row').map((row) => row.getAttribute('aria-label'))
    expect(names().slice(0, 2)).toEqual(['src/cart', 'src/cart/file-0.rs'])
    await user.click(within(dialog.getAllByRole('row')[0]).getByRole('button'))
    expect(names()).toEqual(['src/cart', 'tests'])
    await user.click(dialog.getByRole('button', { name: 'Rollback 100 files' }))
    await waitFor(() => expect(asked).toHaveLength(1))
    expect(asked[0][1].paths).toHaveLength(100)
  })

  it('should commit nothing while a merge is not finished', async () => {
    state = { ...state!, isHalfDone: true }
    await open('Commit')
    await user.type(await screen.findByRole('textbox', { name: 'Commit message' }), 'Now')

    expect(panel('Commit').getByRole<HTMLButtonElement>('button', { name: 'Commit' }).disabled).toBe(true)
    expect(screen.getByText(/merge or a rebase is in progress/)).toBeTruthy()
  })
})

describe('the commits of a codebase', () => {
  const list = () => screen.findByRole('listbox', { name: 'Commits' })
  const subjects = async () =>
    within(await list())
      .queryAllByRole('option')
      .map((row) => row.getAttribute('aria-label') ?? row.textContent)

  it('should list the commits with the names that they have, and say what one changed', async () => {
    const { container } = await open('Git')
    const row = await within(await list()).findByRole('option', {
      name: /once/
    })
    expect(row.textContent).toBe('Ask <b>once</b>mainv1Ada1 December')
    await user.click(row)
    const details = within(await screen.findByRole('region', { name: 'Commit details' }))
    await details.findByText('2 files changed')
    expect(details.getByText('Not twice.')).toBeTruthy()
    expect(details.getByText('4f1c2ab')).toBeTruthy()
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations).toEqual([])

    await user.click(details.getByText('main.rs'))
    const page = await screen.findByRole('article', {
      name: 'main.rs in 4f1c2ab'
    })
    await waitFor(() => expect(page.textContent).toContain('ask();'))
    const sides = within(page).getAllByRole('textbox')
    expect(sides.map((side) => side.getAttribute('aria-label'))).toEqual(['main.rs, Before', 'main.rs, Commit 4f1c2ab'])
    expect(screen.getByRole('button', { name: 'main.rs, 4f1c2ab' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show diff' })).toBeNull()
  })

  it('should list those of the chosen branch, and those that the person looks for', async () => {
    await open('Git')
    const tree = within(await screen.findByRole('treegrid', { name: 'Branches' }))
    await tree.findByRole('row', { name: 'main, checked out' })
    expect(tree.getAllByRole('row').map((row) => row.getAttribute('aria-label'))).toEqual([
      'All branches',
      'Local',
      'main, checked out',
      'faster',
      'origin',
      'origin/main',
      'origin/other'
    ])
    await user.click(tree.getByText('faster'))
    await waitFor(() => expect(listed.at(-1)?.branch).toBe('faster'))
    await user.type(screen.getByRole('searchbox', { name: 'Find a commit' }), ' First ')
    await waitFor(async () => expect(await subjects()).toHaveLength(1))
    expect(listed.at(-1)).toEqual({
      branch: 'faster',
      find: 'First',
      author: null,
      skip: 0
    })
    // Not one for every key.
    expect(listed.filter(({ find }) => find !== null)).toHaveLength(1)

    await user.click(tree.getByText('All branches'))
    await waitFor(() => expect(listed.at(-1)?.branch).toBeNull())
    await user.type(screen.getByRole('searchbox', { name: 'Find a commit' }), 'xyz')
    await screen.findByText(/No commit has this/)
  })

  it('should say how the history begins while there is no commit', async () => {
    state = { ...state!, head: null, upstream: null, ahead: 0 }
    branches = []
    commits = []
    await open('Git')
    expect(await screen.findByText('No commits yet')).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('should read more of them as the person scrolls', async () => {
    commits = [...commits, commit('a'.repeat(40), 'Before the first')]
    await open('Git')
    await waitFor(async () => expect(await subjects()).toHaveLength(2))
    fireEvent.scroll(await list())
    await waitFor(async () => expect(await subjects()).toHaveLength(3))
    expect(listed.map(({ skip }) => skip)).toEqual([0, 2])
  })

  it('should read them again when a branch has moved', async () => {
    await open('Git')
    await waitFor(async () => expect(await subjects()).toHaveLength(2))
    expect(listed).toHaveLength(1)
    commits = [commit('b'.repeat(40), 'Of an agent')]
    branches = branches.map((branch) => ({ ...branch, head: 'b'.repeat(40) }))
    await waitFor(async () => expect(await subjects()).toHaveLength(1), {
      timeout: 4000
    })
    expect(listed).toHaveLength(2)
  })

  it('should fetch and start a branch, and say why it could not', async () => {
    failing.fetch_commits = { code: 'git.unreachable' }
    await open('Git')
    await user.click(await button('Fetch'))
    const git = within(screen.getByRole('region', { name: 'Git' }))
    expect(await git.findByRole('alert')).toBeTruthy()
    await user.click(git.getByRole('button', { name: 'New branch' }))
    await user.keyboard('faster still{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(asked).toMatchObject([['create_branch', { name: 'faster-still' }]])
  })

  it('should draw what leads to what, unless only some of them are listed', async () => {
    commits = [{ ...commits[0], parents: [OTHER] }, commits[1]]
    await open('Git')
    await waitFor(async () => expect(await subjects()).toHaveLength(2))
    const lines = async () =>
      [...(await list()).querySelectorAll('[role=option]')].map((row) => row.querySelectorAll('path[data-line]').length)
    expect(await lines()).toEqual([1, 1])
    await user.type(screen.getByRole('searchbox', { name: 'Find an author' }), 'Ada')
    await waitFor(() => expect(listed.at(-1)?.author).toBe('Ada'))
    expect(await lines()).toEqual([0, 0])
  })

  it('should start a branch at a commit and list those of its author, from its menu', async () => {
    commits = [commits[0], { ...commits[1], author: 'Bob' }]
    await open('Git')
    const row = () => within(shown()).getByRole('option', { name: /First/ })
    const shown = () => screen.getByRole('listbox', { name: 'Commits' })
    await within(await list()).findByRole('option', { name: /First/ })
    await user.pointer({ keys: '[MouseRight]', target: row() })
    await user.click(await screen.findByRole('menuitem', { name: 'Show commits by Bob' }))
    await waitFor(() => expect(listed.at(-1)?.author).toBe('Bob'))
    await waitFor(async () => expect(await subjects()).toHaveLength(1))

    await user.click(row())
    await user.keyboard('{Shift>}{F10}{/Shift}')
    await user.click(await screen.findByRole('menuitem', { name: 'New branch from here…' }))
    expect(await screen.findByText(/It starts at 9e8d7c6, “First”/)).toBeTruthy()
    await user.keyboard('faster still{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(asked).toMatchObject([['create_branch', { name: 'faster-still', at: OTHER }]])
  })

  it('should keep what the person looked at while the panel is hidden', async () => {
    await open('Git')
    await user.type(await screen.findByRole('searchbox', { name: 'Find a commit' }), 'First')
    await user.click(await button('Hide Git'))
    expect(screen.queryByRole('region', { name: 'Git' })).toBeNull()
    await user.click(await button('Git'))
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Find a commit' }).value).toBe('First')
  })
})

describe('the worktrees of a codebase', () => {
  const openWorktrees = async () => {
    const opened = await open('Git')
    await user.click(await screen.findByRole('radio', { name: 'Worktrees' }))
    return {
      ...opened,
      list: within(await screen.findByRole('listbox', { name: 'Worktrees' }))
    }
  }
  const details = () => within(screen.getByRole('region', { name: 'Worktree details' }))

  it('should read only the linked folder until the person allows the others', async () => {
    const { list, container } = await openWorktrees()
    const row = await list.findByRole('option', {
      name: /of an agent/
    })
    expect(row.textContent).toBe('fasterof an agentLockedAsk <b>once</b>1 December')
    await waitFor(() => expect(read).toEqual(['aa']))
    // The question is there at once, with where the worktree is.
    expect(details().getByText(/It never writes in them/)).toBeTruthy()
    expect(details().getByText('/tmp/of an agent')).toBeTruthy()
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    })
    expect(violations).toEqual([])

    await user.click(await button('Allow reading'))
    await details().findByText('3 uncommitted changes')
    await waitFor(() => expect(row.textContent).toContain('3 changed'))
    expect(read).toContain('bb')
    expect(read).not.toContain('cc')

    await user.click(
      within(screen.getByRole('region', { name: 'Git' })).getByRole('button', {
        name: 'More'
      })
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Stop reading worktrees' }))
    expect(await button('Allow reading')).toBeTruthy()
    expect(row.textContent).not.toContain('changed')
  })

  it('should show what was changed in a file there, and the commits of its branch', async () => {
    readsWorktrees = true
    await openWorktrees()
    await user.click(await details().findByText('main.rs'))
    const page = await screen.findByRole('article', {
      name: 'Changes in main.rs, of an agent'
    })
    await waitFor(() => expect(page.textContent).toContain('<b>agent</b>'))
    expect(read).toContain('bb src/main.rs')
    expect(await button('main.rs, of an agent')).toBeTruthy()

    await user.click(await button('Show commits'))
    await screen.findByRole('listbox', { name: 'Commits' })
    await waitFor(() => expect(listed.at(-1)?.branch).toBe('faster'))
  })

  it('should say so when the folder of one is gone', async () => {
    readsWorktrees = true
    const { list } = await openWorktrees()
    await user.click(await list.findByRole('option', { name: /HEAD at 4f1c2ab/ }))
    await details().findByText(/does not find the folder/)
    expect(read).not.toContain('cc')
  })
})
