import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { AnswerToSend } from '@ipc/types/answer-to-send'
import type { CommitOnGitHub } from '@ipc/types/commit-on-github'
import type { FileStatesOfPullRequest } from '@ipc/types/file-states-of-pull-request'
import type { GitHubPlace } from '@ipc/types/github-place'
import type { ImageOfPullRequest } from '@ipc/types/image-of-pull-request'
import type { LinkedPullRequest } from '@ipc/types/linked-pull-request'
import type { NewPullRequestLink } from '@ipc/types/new-pull-request-link'
import type { NewReviewComment } from '@ipc/types/new-review-comment'
import type { PageOfGitHub } from '@ipc/types/page-of-github'
import type { PullRequest } from '@ipc/types/pull-request'
import type { PullRequestAccess } from '@ipc/types/pull-request-access'
import type { PullRequestFiles } from '@ipc/types/pull-request-files'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { PullRequestStart } from '@ipc/types/pull-request-start'
import type { PullRequestToCreate } from '@ipc/types/pull-request-to-create'
import type { PullRequests } from '@ipc/types/pull-requests'
import type { Remark } from '@ipc/types/remark'
import type { Review } from '@ipc/types/review'
import type { ReviewComment } from '@ipc/types/review-comment'
import type { ReviewCommentChange } from '@ipc/types/review-comment-change'
import type { ReviewCommentDeletion } from '@ipc/types/review-comment-deletion'
import type { ReviewSummary } from '@ipc/types/review-summary'
import type { ReviewToSend } from '@ipc/types/review-to-send'
import type { StartOfPullRequest } from '@ipc/types/start-of-pull-request'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { Tracker } from '@ipc/types/tracker'
import type { ViewedFile } from '@ipc/types/viewed-file'
import type { ViewedMark } from '@ipc/types/viewed-mark'

const at = '2026-12-01T08:00:00Z'

const dates = { createdAt: at, updatedAt: at }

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

const BASE = '4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8'

const HEAD = '9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b'

const PARTED = '1111111111111111111111111111111111111111'

const row = (number: number, title: string, more: Partial<PullRequest> = {}): PullRequest => ({
  number,
  title,
  author: 'lena',
  updatedAt: at,
  state: 'open',
  isDraft: false,
  from: 'faster',
  into: 'main',
  labels: [],
  approvedBy: [],
  hasConflicts: false,
  decision: null,
  checks: null,
  ...more
})

const remark = (more: Partial<Remark>): Remark => ({
  kind: 'comment',
  author: 'mo',
  isOwn: false,
  at,
  text: '',
  path: null,
  from: null,
  line: null,
  code: [],
  side: 'after',
  isResolved: false,
  isOutdated: false,
  replies: [],
  answersTo: null,
  isCut: false,
  ...more
})

const HOSTILE = '<img src=x onerror=alert(1)>'

const one: PullRequestRead = {
  number: 128,
  title: `Ask once ${HOSTILE}`,
  author: 'lena',
  isOwn: false,
  createdAt: at,
  state: 'open',
  isDraft: false,
  text: `It is **slow**. ${HOSTILE}`,
  from: 'lena:faster',
  into: 'main',
  labels: [{ name: 'speed', color: '1d76db' }],
  approvedBy: ['ada'],
  base: BASE,
  head: HEAD,
  hasConflicts: false,
  decision: 'reviewRequired',
  additions: 12,
  deletions: 3,
  fileCount: 2,
  checks: [
    { name: 'Check / Linux', state: 'passed' },
    { name: 'Check / Mac', state: 'failed' }
  ],
  commits: [
    { id: PARTED, subject: 'Test it', author: 'Mo', authoredAt: at },
    { id: HEAD, subject: 'Ask once', author: 'Lena', authoredAt: at }
  ],
  remarks: [
    remark({ text: 'Thanks' }),
    remark({
      kind: 'onFile',
      text: 'Twice?',
      path: 'src/pay.ts',
      from: 11,
      line: 12,
      code: ['ask();', `// ${HOSTILE}`],
      isResolved: true,
      answersTo: 3_000_000_001,
      replies: [{ author: 'lena', isOwn: false, at, text: 'Once' }]
    }),
    remark({ kind: 'approved', author: 'ada' })
  ],
  isCut: false
}

const files: PullRequestFiles = {
  base: PARTED,
  files: [
    {
      path: 'src/cart.ts',
      pathBefore: null,
      kind: 'added',
      additions: 1,
      deletions: 0,
      hunks: [{ before: 0, beforeCount: 0, after: 1, afterCount: 1 }]
    },
    {
      path: 'src/pay.ts',
      pathBefore: 'src/old.ts',
      kind: 'modified',
      additions: 1,
      deletions: 1,
      hunks: [{ before: 1, beforeCount: 2, after: 1, afterCount: 1 }]
    }
  ],
  isCut: false
}

const commit: CommitOnGitHub = {
  message: `Ask once\n\nIt was slow. ${HOSTILE}`,
  isMerge: false,
  changes: { ...files, base: BASE, files: files.files.slice(1) }
}

const column = { id: 'to-do', name: 'To do', meaning: 'to-do' } as const

const tracker: Tracker = {
  id: id('ec0'),
  revision: 1,
  key: 'PAY',
  details: { name: 'Shop work', usesSprints: false },
  columns: [column],
  ...dates
}

const ticketOf = (pullRequests: LinkedPullRequest[]): TicketSummary => ({
  id: id('ec1'),
  number: 4,
  revision: 1,
  kind: 'story',
  title: 'Pay at once',
  parentId: null,
  columnId: column.id,
  sprintId: null,
  priority: 'medium',
  labels: [],
  points: null,
  due: null,
  colour: null,
  place: 'i',
  criteriaDone: 0,
  criteriaCount: 0,
  commentCount: 0,
  linkCount: 0,
  pullRequests,
  ...dates
})

const ready: PullRequestStart = {
  is: 'ready',
  branch: 'pay-4-faster',
  into: 'main',
  commitCount: 2,
  commits: [
    { id: HEAD, subject: 'Ask once' },
    { id: PARTED, subject: 'Test it' }
  ],
  head: HEAD,
  changes: { ...files, base: PARTED },
  title: 'Ask once',
  text: '- Ask once\n- Test it'
}

/** What the core says next, how it fails at what, and what it was asked. */
let place: GitHubPlace | null

let allowed: string | null

let list: PullRequests

let read: PullRequestRead

let review: Review

let viewed: ViewedFile[]

let linked: LinkedPullRequest[]

let start: PullRequestStart

let branch: string | null

let failing: Record<string, string>

let asked: [command: string, args: unknown][]

beforeEach(() => {
  localStorage.clear()
  place = { remote: 'origin', host: 'github.com', repository: 'acme/shop' }
  allowed = null
  list = {
    viewer: 'mo',
    waiting: [row(128, 'Ask once', { checks: 'failed', decision: 'approved' })],
    own: [row(131, 'Later', { author: 'mo', isDraft: true, checks: 'running' })],
    others: [row(119, 'Other', { hasConflicts: true, checks: 'failed' })],
    isCut: false
  }
  read = one
  review = { revision: 0, summary: '', comments: [] }
  viewed = []
  linked = []
  start = ready
  branch = 'pay-4-faster'
  failing = {}
  asked = []
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown }
    if (/pull_request|github|gh_page|review|send_answer|viewed|web_page/.test(command)) {
      asked.push([command, args])
    }
    if (failing[command]) {
      throw { kind: 'user', message: 'It failed.', code: failing[command] }
    }
    const codebase = () => ({
      id: id('ee0'),
      folder: '/Users/someone/shop',
      createdAt: at,
      readsWorktrees: false,
      pullRequestsOf: allowed
    })
    const ticket = () => ({
      summary: ticketOf(linked),
      description: '',
      criteria: [],
      comments: [],
      attachments: [],
      linked: []
    })
    switch (command) {
      case 'list_trackers':
        return [{ tracker, open: 1, running: null, progress: { tickets: 1, underWay: 0, done: 0 } }]
      case 'read_board':
        return { tracker, sprints: [], tickets: [ticketOf(linked)] }
      case 'read_ticket':
        return ticket()
      case 'link_pull_request': {
        const { id, codebase, number } = args as NewPullRequestLink
        const repository = 'acme/shop'
        linked = [{ id, codebaseId: codebase.id, repository, number }]
        return ticket()
      }
      case 'unlink_pull_request':
        linked = []
        return ticket()
      case 'list_tickets_of_pull_request': {
        const { id: trackerId, key: trackerKey } = tracker
        const ticket = ticketOf(linked)
        return linked.map(() => ({ trackerId, trackerKey, column, ticket }))
      }
      case 'list_pull_requests_by_number':
        return [row(128, 'Ask once', { state: 'merged' })]
      case 'list_workspaces':
        return [workspace]
      case 'list_projects':
        return [project]
      case 'read_last_saved':
        return { at: null }
      case 'list_linked_folders':
        return []
      case 'list_codebases':
        return [codebase()]
      case 'read_git_state':
        return {
          head: HEAD,
          branch,
          upstream: null,
          ahead: 0,
          behind: 0,
          changes: [],
          isCut: false,
          ignored: [],
          isHalfDone: false
        }
      case 'list_branches':
        return ['main', 'origin/main', 'origin/next'].map((name) => ({
          name,
          isRemote: name !== 'main',
          isHere: false,
          head: HEAD
        }))
      case 'push_commits':
        start = ready
        return null
      case 'start_pull_request': {
        const { into } = args as StartOfPullRequest
        return start.is === 'ready' && into ? { ...start, into } : start
      }
      case 'create_pull_request':
        return 132
      case 'find_pull_requests':
        return place
      case 'allow_pull_requests':
        allowed = (args as PullRequestAccess).repository
        return codebase()
      case 'list_pull_requests':
        return list
      case 'read_pull_request':
        return read
      case 'list_pull_request_files':
        return files
      case 'read_pull_request_file':
        return (args as FileStatesOfPullRequest).pathBefore
          ? { before: 'ask();\nask();\n', after: 'ask();\n' }
          : { before: null, after: `// ${HOSTILE}\n` }
      case 'read_pull_request_commit':
        return commit
      case 'list_viewed_files':
        return viewed
      case 'mark_file_viewed': {
        const { path, isViewed } = args as ViewedMark
        viewed = [...viewed.filter((file) => file.path !== path), ...(isViewed ? [{ path, isChanged: false }] : [])]
        return null
      }
      case 'read_review':
        return review
      case 'add_review_comment': {
        const { id, spot, text } = args as NewReviewComment
        const comment = {
          id,
          revision: 1,
          ...spot,
          text,
          authorApp: null,
          ...dates
        }
        return (review = {
          ...review,
          comments: [...review.comments, comment]
        })
      }
      case 'change_review_comment': {
        const { id, revision, text } = args as ReviewCommentChange
        return (review = {
          ...review,
          comments: review.comments.map((comment) =>
            comment.id === id ? { ...comment, revision: revision + 1, text } : comment
          )
        })
      }
      case 'delete_review_comment': {
        const { id } = args as ReviewCommentDeletion
        return (review = {
          ...review,
          comments: review.comments.filter((comment) => comment.id !== id)
        })
      }
      case 'write_review_summary': {
        const { revision, summary } = args as ReviewSummary
        return (review = { ...review, revision: revision + 1, summary })
      }
      case 'read_pull_request_image': {
        const { address } = args as ImageOfPullRequest
        if (!address.startsWith('https://github.com/')) {
          throw { kind: 'user', message: 'It is none.', code: 'github.no-image' }
        }
        return [...new TextEncoder().encode(address)]
      }
      case 'send_answer': {
        const { comment, text } = args as AnswerToSend
        const answer = { author: 'me', isOwn: true, at, text }
        read = {
          ...read,
          remarks: read.remarks.map((one) =>
            one.answersTo === comment ? { ...one, replies: [...one.replies, answer] } : one
          )
        }
        return null
      }
      case 'send_review':
        return (review = { revision: 0, summary: '', comments: [] })
      case 'open_on_github':
      case 'open_gh_page':
        return null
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

const user = userEvent.setup()

const panel = () => within(screen.getByRole('region', { name: 'Pull requests' }))

const button = (name: string | RegExp) => screen.findByRole('button', { name })

const commands = () => asked.map(([command]) => command)

const open = async () => {
  const view = render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click(await button('Pull requests'))
  return view
}

const openOne = async () => {
  allowed = 'acme/shop'
  const view = await open()
  await user.click(await panel().findByRole('option', { name: /Ask once/ }))
  await screen.findByRole('heading', { level: 1 })
  return view
}

describe('the pull requests of a codebase', () => {
  it('should ask GitHub nothing before the person turns it on, and nothing after they turn it off', async () => {
    await open()

    await panel().findByText(/about acme\/shop alone/)
    expect(new Set(commands())).toEqual(new Set(['find_pull_requests']))

    await user.click(await button('Turn on for shop'))
    await user.click(await panel().findByRole('option', { name: /Ask once/ }))
    await button(/^Close #128/)
    await user.click(panel().getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Turn off for shop' }))

    await button('Turn on for shop')
    expect(allowed).toBeNull()
    expect(screen.queryByRole('button', { name: /^Close #128/ })).toBeNull()
  })

  it('should stay offline when the remote leads to another repository since', async () => {
    allowed = 'acme/other'
    await open()

    await button('Turn on for shop')
    expect(commands()).not.toContain('list_pull_requests')
  })

  it.each([
    [{ remote: 'origin', host: 'gitlab.com', repository: null }, /“origin” of shop is on gitlab.com/],
    [{ remote: 'backup', host: null, repository: null }, /“backup” of shop is not on a server/],
    [null, /shop has no remote yet/]
  ])('should have nothing to turn on for %o', async (where, words) => {
    place = where
    await open()

    await panel().findByText(words)
    expect(screen.queryByRole('button', { name: /Turn on/ })).toBeNull()
  })

  it('should list each group with what stands in the way of each one', async () => {
    allowed = 'acme/shop'
    const { container } = await open()

    const rows = await panel().findAllByRole('option')
    const signs = rows.map((row) =>
      within(row)
        .getAllByRole('img')
        .map((sign) => sign.getAttribute('aria-label'))
    )
    expect(signs).toEqual([['Checks failed'], ['Draft'], ['Merge conflicts']])
    expect(rows[0].textContent).toMatch(/^Ask once#128 lena\d+ d$/)
    for (const name of ['Waiting for your review', 'Yours', 'Others']) {
      expect(panel().getByText(name)).toBeDefined()
    }
    await user.click(panel().getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Open on GitHub' }))
    const [, args] = asked.find(([command]) => command === 'open_on_github')!
    expect((args as PageOfGitHub).number).toBeNull()
    expect((await axe.run(container)).violations).toEqual([])
  })

  it('should guide a person who has no gh', async () => {
    allowed = 'acme/shop'
    failing = { list_pull_requests: 'github.no-gh' }
    await open()

    await panel().findByText('brew install gh')
    panel().getByText('gh auth login')
    await user.click(await button('download gh'))
    expect(commands()).toContain('open_gh_page')
    failing = {}
    await user.click(await button('Look again'))
    await panel().findByRole('option', { name: /Ask once/ })
  })

  it.each([
    ['github.not-signed-in', 'gh auth login'],
    ['github.no-scope', /gh auth refresh .*repo/],
    ['github.single-sign-on', /gh auth refresh/],
    ['github.not-shown', /gh auth switch/]
  ])('should say what helps against %s', async (code, command) => {
    allowed = 'acme/shop'
    failing = { list_pull_requests: code }
    await open()

    await panel().findByText(command)
    await button('Open the terminal')
  })

  it('should keep what was read when GitHub cannot be reached', async () => {
    allowed = 'acme/shop'
    await open()
    await panel().findByRole('option', { name: /Ask once/ })
    failing = { list_pull_requests: 'github.unreachable' }

    await user.click(await button('Refresh'))

    await panel().findByText(/GitHub cannot be reached. You see the pull requests as they were today at/)
    panel().getByRole('option', { name: /Ask once/ })
  })

  it('should show what a pull request says, its state and what was said, as text', async () => {
    const { container } = await openOne()
    const page = within(screen.getByRole('article', { name: 'Pull request #128' }))

    expect(page.getByRole('heading', { level: 1 }).textContent).toBe(one.title)
    page.getByText('slow', { selector: 'strong' })
    page.getByText('1 of 2 checks failed')
    page.getByText('Check / Mac')
    expect(page.queryByText('Check / Linux')).toBeNull()
    await user.click(page.getByRole('button', { name: 'Show all checks' }))
    page.getByText('Check / Linux')
    page.getByText('A review is required')
    page.getByText('No merge conflicts with main')
    page.getByText('Resolved')
    page.getByText('Approved by ada')
    within(page.getByRole('list', { name: 'Labels' })).getByText('speed')
    page.getByText('lines 11 to 12')
    page.getByText('Once')
    expect(container.querySelector('article [onerror]')).toBeNull()
    expect((await axe.run(container)).violations).toEqual([])

    await user.click(page.getByRole('radio', { name: /^Commits/ }))
    within(page.getByRole('listbox', { name: 'Commits' })).getByText('9e8d7c6')
  })

  it('should show the changes of a file since the branch parted', async () => {
    await openOne()

    await user.click(await button('Show pay.ts in Files'))

    const list = await screen.findByRole('treegrid', { name: 'Files of the pull request' })
    const rows = within(list).getAllByRole('row')
    expect(rows.map((row) => row.getAttribute('aria-selected'))).toEqual([null, 'false', 'true'])
    await screen.findByText('main, src/old.ts')
    const file = asked.find(([command]) => command === 'read_pull_request_file')![1] as FileStatesOfPullRequest
    expect([file.base, file.head, file.path, file.pathBefore]).toEqual([PARTED, HEAD, 'src/pay.ts', 'src/old.ts'])
    await user.click(rows[1])
    await waitFor(() => expect(document.querySelector('article')!.textContent).toContain(HOSTILE))
    expect(document.querySelector('article [onerror]')).toBeNull()
  })

  it('should close and open a folder of the changed files, and keep the file on screen', async () => {
    await openOne()
    await user.click(await button('Show pay.ts in Files'))
    const list = within(await screen.findByRole('treegrid', { name: 'Files of the pull request' }))

    await user.click(list.getByText('src'))
    expect(list.getAllByRole('row')).toHaveLength(1)
    screen.getByText('main, src/old.ts')

    await user.click(list.getByText('src'))
    expect(list.getAllByRole('row')).toHaveLength(3)
  })

  it('should mark a file as viewed on GitHub only when the person ticks it, and take that back', async () => {
    viewed = [{ path: 'src/cart.ts', isChanged: true }]
    const { container } = await openOne()
    await user.click(screen.getByRole('radio', { name: /^Files/ }))

    await screen.findByText('Changed since you viewed it')
    screen.getByText('0 of 2 files viewed')
    expect(commands()).not.toContain('mark_file_viewed')
    await user.click(screen.getByRole('checkbox', { name: 'Viewed' }))
    await screen.findByText('1 of 2 files viewed')
    expect(screen.queryByText('Changed since you viewed it')).toBeNull()

    // The list of the files only shows it: the box above the changes is the one way to mark a file.
    await user.click(screen.getByRole('row', { name: /pay.ts/ }))
    await user.keyboard(' ')
    screen.getByText('1 of 2 files viewed')
    within(screen.getByRole('row', { name: /pay.ts/ })).getByRole('img', { name: 'Not viewed' })
    await user.click(screen.getByRole('checkbox', { name: 'Viewed' }))
    await screen.findByText('2 of 2 files viewed')
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    expect(within(screen.getByRole('row', { name: /pay.ts/ })).getByRole('img', { name: 'Viewed' })).toBeDefined()
    await user.click(screen.getByRole('checkbox', { name: 'Viewed' }))
    await screen.findByText('1 of 2 files viewed')
    await waitFor(() => {
      const marks = asked.filter(([command]) => command === 'mark_file_viewed').map(([, args]) => args as ViewedMark)
      expect(marks.map(({ number, path, isViewed }) => [number, path, isViewed])).toEqual([
        [128, 'src/cart.ts', true],
        [128, 'src/pay.ts', true],
        [128, 'src/pay.ts', false]
      ])
    })
    expect((await axe.run(container)).violations).toEqual([])
  })

  it('should open a link of a description in the browser only by a press, and say when nothing could', async () => {
    failing = { open_web_page: 'web.no-browser' }
    read = { ...read, text: 'By a [thread](https://web.invalid/thread).' }
    await openOne()
    const link = await screen.findByRole('button', { name: 'thread' })
    expect(link.nextSibling?.textContent).toBe(' (web.invalid)')
    expect(commands()).not.toContain('open_web_page')

    await user.click(link)

    expect(asked.findLast(([command]) => command === 'open_web_page')?.[1]).toEqual({
      address: 'https://web.invalid/thread'
    })
    await waitFor(() => expect(document.querySelector('article [role="alert"]')).not.toBeNull())
  })

  it('should keep how wide the person made the files, also for those of a commit', async () => {
    await openOne()
    await user.click(screen.getByRole('radio', { name: /^Files/ }))

    ;(await screen.findByRole('separator', { name: 'Resize the files' })).focus()
    await user.keyboard('{ArrowRight}')
    await user.click(screen.getByRole('radio', { name: /^Commits/ }))
    await user.click(await screen.findByRole('option', { name: /^Ask once.*Lena/ }))

    const handle = await screen.findByRole('separator', { name: 'Resize the files' })
    expect(handle.getAttribute('aria-valuenow')).toBe('296')
  })

  it('should take a mark away that GitHub refused, say why, and not send it again', async () => {
    failing = { mark_file_viewed: 'github.unreachable' }
    await openOne()
    await user.click(screen.getByRole('radio', { name: /^Files/ }))

    await user.click(await screen.findByRole('checkbox', { name: 'Viewed' }))

    await screen.findByText(/The files that you viewed are not up to date. GitHub cannot be reached/)
    await screen.findByText('0 of 2 files viewed')
    expect(commands().filter((command) => command === 'mark_file_viewed')).toHaveLength(1)
  })

  it('should show what one commit says and changes, as text, and lead to the one beside it', async () => {
    const { container } = await openOne()
    await user.click(screen.getByRole('radio', { name: /^Commits/ }))
    await user.click(await screen.findByRole('option', { name: /^Ask once.*Lena/ }))

    const open = within(await screen.findByRole('region', { name: 'Commit 9e8d7c6' }))
    await open.findByText(/It was slow/)
    expect(document.querySelector('article [onerror]')).toBeNull()
    await open.findByRole('row', { name: /pay.ts/ })
    await open.findByText('Before, src/old.ts')
    const file = asked.find(([command]) => command === 'read_pull_request_file')![1] as FileStatesOfPullRequest
    expect([file.base, file.head]).toEqual([BASE, HEAD])
    expect(open.queryByRole('checkbox')).toBeNull()
    expect(open.getByRole('button', { name: 'Next commit' })).toHaveProperty('disabled', true)
    expect((await axe.run(container)).violations).toEqual([])

    await user.click(open.getByRole('button', { name: 'Previous commit' }))
    await screen.findByText('1 of 2')
    await user.click(await button('All commits'))
    expect(screen.getAllByRole('option', { name: /^(Test it.*Mo|Ask once.*Lena)/ })).toHaveLength(2)
  })
})

describe('a review of a pull request', () => {
  const draft = (more: Partial<ReviewComment> = {}): ReviewComment => ({
    id: id('ec1'),
    revision: 1,
    commit: HEAD,
    path: 'src/pay.ts',
    side: 'after',
    from: 1,
    to: 1,
    authorApp: null,
    text: 'Why **twice**?',
    ...dates,
    ...more
  })
  const argsOf = (command: string) => asked.filter(([name]) => name === command).map(([, args]) => args)
  const dialog = async () => within(await screen.findByRole('dialog'))

  it('should keep a comment on the selected lines, and send nothing', async () => {
    await openOne()
    await user.click(await button('Show pay.ts in Files'))
    await user.click(await button('Comment on the selected lines'))

    const field = await screen.findByRole('textbox', {
      name: 'Comment on line 1'
    })
    await user.type(field, 'Why?')
    // What is typed stays while they look at something else.
    await user.click(screen.getByRole('radio', { name: 'Overview' }))
    await user.click(screen.getByRole('radio', { name: /^Files/ }))
    await user.click(await button('Add to review'))

    await screen.findByText('Not sent')
    screen.getByText('1 comment not sent')
    const [added] = argsOf('add_review_comment') as NewReviewComment[]
    expect([added.number, added.text, added.spot]).toEqual([
      128,
      'Why?',
      { commit: HEAD, path: 'src/pay.ts', side: 'after', from: 1, to: 1 }
    ])
    expect(commands()).not.toContain('send_review')
  })

  it('should change and delete a comment that is not sent', async () => {
    review = { revision: 0, summary: '', comments: [draft()] }
    const { container } = await openOne()
    const own = () => within(screen.getByRole('region', { name: 'Your review' }))

    own().getByText('twice', { selector: 'strong' })
    expect((await axe.run(container)).violations).toEqual([])
    await user.click(own().getByRole('button', { name: 'Edit' }))
    const field = own().getByRole('textbox', { name: 'Comment on line 1' })
    await user.clear(field)
    await user.type(field, 'Fine')
    await user.click(own().getByRole('button', { name: 'Save comment' }))
    await own().findByText('Fine')

    await user.click(own().getByRole('button', { name: 'Delete' }))
    ;(await dialog()).getByText(/This can’t be undone/)
    await user.click(await button('Delete comment'))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Your review' })).toBeNull())
    expect(argsOf('delete_review_comment')).toMatchObject([{ revision: 2 }])
  })

  it('should say which comments an app drafted, here and before it is sent', async () => {
    const authorApp = 'Claude Code'
    review = { revision: 0, summary: '', comments: [draft({ authorApp })] }
    await openOne()

    within(screen.getByRole('region', { name: 'Your review' })).getByText(authorApp)
    await user.click(await button('Send review'))
    ;(await dialog()).getByText(/Claude Code drafted 1 comment/)
  })

  it('should send a review only once the person says so, with the commit that they saw', async () => {
    review = {
      revision: 0,
      summary: '',
      comments: [draft(), draft({ id: id('ec2'), commit: BASE })]
    }
    await openOne()
    screen.getByText('On an older commit')

    await user.click(await button('Send review'))
    ;(await dialog()).getByText(/1 of them goes as a review before it/)
    await user.click(screen.getByRole('radio', { name: /Request changes/ }))
    await user.click(await button('Send to GitHub'))
    ;(await dialog()).getByText('Write what has to change.')
    expect(commands()).not.toContain('send_review')

    await user.type(screen.getByRole('textbox', { name: 'Summary' }), 'Not yet')
    await user.click(await button('Send to GitHub'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const [sent] = argsOf('send_review') as ReviewToSend[]
    expect([sent.number, sent.head, sent.verdict]).toEqual([128, HEAD, 'requestChanges'])
    expect(argsOf('write_review_summary')).toMatchObject([{ summary: 'Not yet' }])
    expect(screen.queryByText('Not sent')).toBeNull()
  })

  it('should keep the summary when it is not sent now', async () => {
    await openOne()
    await user.click(await button('Send review'))
    await user.type(screen.getByRole('textbox', { name: 'Summary' }), 'Later')
    await user.click(await button('Cancel'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(await button('Send review'))
    const field = screen.getByRole('textbox', { name: 'Summary' })
    expect((field as HTMLTextAreaElement).value).toBe('Later')
    expect(commands()).not.toContain('send_review')
  })

  it('should say why GitHub refused it, and keep it', async () => {
    review = { revision: 0, summary: '', comments: [draft()] }
    failing = { send_review: 'review.another-pending' }
    await openOne()
    await user.click(await button('Send review'))
    await user.click(await button('Send to GitHub'))

    await screen.findByText(/You began another review/)
    await user.click(await button('Open on GitHub'))
    await user.click(await button('Cancel'))
    await screen.findByText('Not sent')
  })

  it('should offer what GitHub allows alone', async () => {
    read = { ...one, isOwn: true }
    await openOne()
    await user.click(await button('Send review'))

    const choice = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name }).disabled
    expect([/^Comment/, /^Approve/, /^Request changes/].map(choice)).toEqual([false, true, true])
  })

  it('should have nothing to send for one that is not open any more', async () => {
    read = { ...one, state: 'merged' }
    await openOne()
    expect(screen.queryByRole('button', { name: 'Send review' })).toBeNull()

    await user.click(await button('Show pay.ts in Files'))
    await user.click(await button('Comment on the selected lines'))
    await screen.findByText('This pull request is not open any more.')
  })
})

describe('a pull request and the items of trackers', () => {
  const link = async () => {
    await user.click(await button('Link an item of a tracker'))
    await user.click(await screen.findByRole('menuitem', { name: /PAY-4 Pay at once/ }))
    await button('Unlink PAY-4')
  }

  it('should show on the board how far a linked one is, and lead from one to the other', async () => {
    const { container } = await openOne()
    expect(commands()).not.toContain('list_pull_requests_by_number')
    await link()
    expect((await axe.run(container)).violations).toEqual([])

    await user.click(await button(/^Story PAY-4 Pay at once/))
    await user.click(await button('Shop work'))

    const pull = await button('Pull request #128 merged')
    expect((await axe.run(container)).violations).toEqual([])
    const { codebaseId } = linked[0]
    expect(asked).toContainEqual([
      'list_pull_requests_by_number',
      {
        codebase: {
          workspaceId: workspace.id,
          projectId: project.id,
          id: codebaseId
        },
        numbers: [128]
      }
    ])
    await user.click(pull)
    await screen.findByRole('article', { name: 'Pull request #128' })

    await user.click(await button('Unlink PAY-4'))
    await screen.findByText(/^Its board then shows/)
    expect(linked).toEqual([])
  })

  it('should lose its link from the item too', async () => {
    await openOne()
    await link()
    await user.click(await button(/^Story PAY-4 Pay at once/))

    await user.click(await button('Details'))
    await user.click(await button('Remove the link: #128'))

    await waitFor(() => expect(linked).toEqual([]))
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Pull requests' })).toBeNull())
  })

  it('should ask nothing about one of a repository that the person did not turn on', async () => {
    linked = [{ id: '1', codebaseId: id('ee0'), repository: 'acme/old', number: 128 }]
    await openOne()
    await user.click(await button('Trackers'))
    await user.click(await button(/^Shop work/))

    await screen.findByText('#128', { selector: 'span > span' })

    expect(screen.queryByRole('button', { name: /^#128 Merged/ })).toBeNull()
    expect(commands()).not.toContain('list_pull_requests_by_number')
  })
})

describe('an image in the text of a pull request', () => {
  /** Reads an image as the web view does: the bytes of a good one say so in these tests. */
  const readImage = vi.fn(async (blob: Blob) => {
    if (!(await blob.text()).endsWith('good')) {
      throw new Error('It is no image.')
    }
    return { width: 4096, height: 1024, close: () => {} }
  })

  beforeEach(() => {
    readImage.mockClear()
    vi.stubGlobal('createImageBitmap', readImage)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    return () => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })

  const openWith = async (text: string) => {
    allowed = 'acme/shop'
    read = { ...read, text }
    await open()
    await user.click(await panel().findByText('Ask once'))
    return within(await screen.findByRole('article', { name: 'Pull request #128' }))
  }

  it('should be drawn from its bytes, and never be loaded by the page', async () => {
    const page = await openWith('![The new price](https://github.com/good)')

    const image = await page.findByRole<HTMLCanvasElement>('img', { name: 'The new price' })

    expect([image.tagName, image.width, image.height]).toEqual(['CANVAS', 2048, 512])
    // One with a type could be read as a page of its own.
    expect(readImage.mock.calls[0][0].type).toBe('')
    expect(document.querySelector('img[src^="http"]')).toBeNull()
  })

  it.each([
    ['is on another server', 'https://example.com/good'],
    ['cannot be drawn', 'https://github.com/broken']
  ])('should be a line that opens the pull request on GitHub when it %s', async (_, address) => {
    const page = await openWith(`Before\n\n![](${address})\n\nAfter`)

    await user.click(await page.findByRole('button', { name: 'Show on GitHub' }))

    page.getByText('An image')
    expect(asked.findLast(([command]) => command === 'open_on_github')?.[1]).toMatchObject({ number: 128 })
  })
})

describe('an answer to a comment', () => {
  const openRemark = async () => {
    allowed = 'acme/shop'
    await open()
    await user.click(await panel().findByText('Ask once'))
    return within(await screen.findByRole('article', { name: 'Pull request #128' }))
  }
  const answers = () => asked.flatMap(([command, args]) => (command === 'send_answer' ? [args] : []))

  it('should go to GitHub by its button alone, once, and stay below the comment', async () => {
    const page = await openRemark()
    // One can be given only below the lines of a file.
    const field = await page.findByRole('textbox', { name: 'Answer mo' })
    const send = page.getByRole<HTMLButtonElement>('button', { name: 'Send to GitHub' })
    expect(send.disabled).toBe(true)

    await user.type(field, 'Yes, **twice**.{Enter}{Meta>}{Enter}{/Meta}')
    await user.click(page.getByRole('radio', { name: /Commits/ }))
    await user.click(page.getByRole('radio', { name: /Overview/ }))
    expect(answers()).toEqual([])
    await user.click(page.getByRole('button', { name: 'Send to GitHub' }))

    await page.findByText('twice')
    expect(answers()).toEqual([expect.objectContaining({ number: 128, comment: 3_000_000_001 })])
    expect(page.getByRole<HTMLTextAreaElement>('textbox', { name: 'Answer mo' }).value).toBe('')
  })

  it('should stay where it was written when nobody knows whether it was sent, and not go again by itself', async () => {
    failing = { send_answer: 'answer.unsure' }
    const page = await openRemark()
    await user.type(await page.findByRole('textbox', { name: 'Answer mo' }), 'Yes')

    await user.click(page.getByRole('button', { name: 'Send to GitHub' }))

    await page.findByText(/does not know whether GitHub got your answer/)
    expect(page.getByRole<HTMLTextAreaElement>('textbox', { name: 'Answer mo' }).value).toBe('Yes')
    expect(answers()).toHaveLength(1)
  })
})

describe('a new pull request', () => {
  const page = async () => within(await screen.findByRole('article', { name: 'New pull request' }))
  const titleIn = (form: Awaited<ReturnType<typeof page>>) =>
    form.findByRole<HTMLTextAreaElement>('textbox', { name: 'Title' })
  const sent = () =>
    asked.flatMap(([command, args]) => (command === 'create_pull_request' ? [(args as PullRequestToCreate).new] : []))

  const openForm = async () => {
    allowed = 'acme/shop'
    const view = await open()
    await user.click(await button('Create pull request'))
    return view
  }

  it('should say what the commits say and what it has, and link the item that the branch names', async () => {
    const { baseElement } = await openForm()
    const form = await page()
    await form.findByText('PAY-4 Pay at once')
    const title = await titleIn(form)
    expect(title.value).toBe('Ask once')
    form.getByText('From your first commit. Write another title if you like.')
    form.getByText('2 commits, 2 files,')
    expect(within(form.getByRole('list', { name: 'Commits' })).getAllByRole('listitem')).toHaveLength(2)
    expect((await axe.run(baseElement)).violations).toEqual([])
    expect(sent()).toEqual([])

    await user.type(title, ' only')
    await user.click(form.getByRole('button', { name: 'Create as draft' }))

    await button(/^Close #132/)
    expect(screen.queryByRole('tab', { name: 'New pull request' })).toBeNull()
    expect(sent()).toEqual([
      {
        branch: 'pay-4-faster',
        into: 'main',
        title: 'Ask once only',
        text: '- Ask once\n- Test it',
        isDraft: true
      }
    ])
    expect(linked).toMatchObject([{ number: 132 }])
  })

  it('should show what a file changes once it is pressed', async () => {
    await openForm()
    const form = await page()
    const file = await form.findByRole('button', { name: /pay\.ts.*was old\.ts/ })
    expect(commands()).not.toContain('read_pull_request_file')

    await user.click(file)

    await waitFor(() => expect(commands()).toContain('read_pull_request_file'))
    const [, args] = asked.find(([command]) => command === 'read_pull_request_file')!
    expect(args).toMatchObject({ base: PARTED, head: HEAD, path: 'src/pay.ts', pathBefore: 'src/old.ts' })
  })

  it('should keep what was typed for another base and after it was closed, and link nothing when they want none', async () => {
    await openForm()
    let form = await page()
    await user.click(await form.findByRole('button', { name: 'Link no item' }))
    const title = await titleIn(form)
    await user.clear(title)
    await user.click(form.getByRole('button', { name: 'Create pull request' }))
    await form.findByText('Write a title.')
    await user.type(title, 'Mine')
    await user.click(form.getByRole('button', { name: 'Merge into main' }))
    await user.click(await screen.findByRole('menuitem', { name: 'next' }))
    await form.findByRole('button', { name: 'Merge into next' })
    await user.click(await button('Close New pull request'))
    await user.click(await button('Create pull request'))
    form = await page()
    await form.findByRole('button', { name: 'Merge into next' })

    await user.click(form.getByRole('button', { name: 'Create pull request' }))

    await button(/^Close #132/)
    expect(sent()).toMatchObject([{ title: 'Mine', into: 'next', isDraft: false }])
    expect(linked).toEqual([])
  })

  it('should push first when GitHub does not have the commits, and create nothing by itself', async () => {
    allowed = 'acme/shop'
    start = { is: 'notPushed', branch: 'pay-4-faster', commits: 2 }
    await open()
    await panel().findByText('2 commits are only on this Mac')

    await user.click(await button('Push, then create'))

    await titleIn(await page())
    expect(sent()).toEqual([])
  })

  it('should not go on to create one when the push failed', async () => {
    allowed = 'acme/shop'
    start = { is: 'notPushed', branch: 'pay-4-faster', commits: 1 }
    failing = { push_commits: 'git.refused' }
    await open()

    await user.click(await button('Push, then create'))

    await panel().findByText('The push failed')
    expect(screen.queryByRole('article', { name: 'New pull request' })).toBeNull()
  })

  it.each<[PullRequestStart, string]>([
    [{ is: 'noBranch' }, 'Check out a branch to propose a change.'],
    [{ is: 'elsewhere', branch: 'x' }, 'It goes to a remote that is not on GitHub.'],
    [{ is: 'intoItself', branch: 'main', into: 'main' }, 'Create a branch to propose a change.'],
    [{ is: 'nothingNew', branch: 'x', into: 'main' }, 'It has no commit that main doesn’t have.']
  ])('should offer nothing to create for %o, and say why', async (is, words) => {
    allowed = 'acme/shop'
    start = is
    await open()

    const card = within(await panel().findByRole('region', { name: 'Checked-out branch' }))
    await card.findByText(words)
    expect(card.queryByRole('button')).toBeNull()
  })

  it('should lead to the one that is there already', async () => {
    allowed = 'acme/shop'
    start = { is: 'open', number: 131 }
    await open()

    await user.click(await button('Open #131'))

    await button(/^Close #131/)
  })

  it('should say so when nobody knows whether it was created, and what GitHub has by now', async () => {
    failing = { create_pull_request: 'pull-request.unsure' }
    await openForm()
    const form = await page()
    await user.click(await form.findByRole('button', { name: 'Create pull request' }))
    await form.findByText(/does not know whether GitHub created it/)

    start = { is: 'open', number: 132 }
    await user.click(form.getByRole('button', { name: 'Create pull request' }))

    await form.findByRole('button', { name: 'Open #132' })
    expect(screen.queryByText(/does not know/)).toBeNull()
  })

  it('should say that it is there when only the link failed', async () => {
    failing = { link_pull_request: 'ticket.not-found' }
    await openForm()
    const form = await page()
    await form.findByText('PAY-4 Pay at once')
    await user.click(form.getByRole('button', { name: 'Create pull request' }))

    await form.findByText('#132 is on GitHub')
    form.getByText(/could not be linked/)
    await user.click(await button('Open #132'))

    await button(/^Close #132/)
    expect(sent()).toHaveLength(1)
  })

  it('should be offered once after a push, and only where pull requests are turned on', async () => {
    allowed = 'acme/shop'
    await open()
    await user.click(await button('Code'))
    await user.click(await button('Push'))
    await user.click(await button('Create pull request'))
    await titleIn(await page())
    await user.click(await button('Close New pull request'))
    await user.click(await button('Dismiss'))
    expect(screen.queryByRole('button', { name: 'Create pull request' })).toBeNull()

    await user.click(await button('Pull requests'))
    await user.click(panel().getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Turn off for shop' }))
    await button('Turn on for shop')
    asked = []
    await user.click(await button('Code'))
    await user.click(await button('Push'))
    await user.click(await button(/^Branch /))
    await screen.findByRole('menuitem', { name: 'Fetch' })
    expect(screen.queryByRole('menuitem', { name: 'Create pull request' })).toBeNull()
    expect(commands()).not.toContain('start_pull_request')
  })
})
