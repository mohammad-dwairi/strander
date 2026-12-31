import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { hostileSamples } from '../src/components/markdown/__tests__/hostile.ts'
import { AiApp } from './ai-app'
import { FOLDER, startEmpty } from './codebase'
import { call } from './core'
import { enter } from './enter'
import { openMenuOf } from './hands'
import { showPanel } from './panels'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

/** Where the build of these tests looks for `gh`. This one answers with the files beside it, and reaches nothing. */
const GH = '/tmp/strander-e2e-gh'

/** Where the build that is tested writes down what it would have opened. */
const BROWSER = '/tmp/strander-e2e-browser'

const REMOTE = 'https://github.com/acme/shop.git'

const BASE = '4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8'

const HEAD = '9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b'

const at = new Date(Date.now() - 86_400_000).toISOString()

const answer = (name: string, what: unknown) => writeFileSync(`${GH}/${name}.json`, JSON.stringify(what))

const install = () => {
  writeFileSync(
    `${GH}/gh`,
    `#!/bin/sh
cd ${GH}
[ -f refusal ] && { cat refusal >&2; exit 4; }
case "$*" in
  *POST*/reviews) cat > sent.json; echo "{}"; exit ;;
  *POST*/pulls) cat > created.json; echo '{"number": 128}'; exit ;;
  *--input*) asked=$(cat) ;;
  *) asked="$*" ;;
esac
case "$asked" in
  *mutation*) printf '%s' "$asked" > marked.json; echo '{"data": {"done": {"pullRequest": {"id": "PR_128"}}}}' ;;
  *viewerViewedState*) cat viewed.json ;;
  */commits/*) cat commit.json ;;
  *total_commits*) cat commits.json ;;
  *'pulls?state=open'*) echo "[]" ;;
  */git/ref/*) echo '{"sha": "${HEAD}"}' ;;
  *repos/acme/shop) echo '{"name": "main"}' ;;
  */compare/*) cat parted.json ;;
  */files*) cat files.json ;;
  *'viewer {'*) cat list.json ;;
  *'n128: pullRequest('*) cat linked.json ;;
  *'pullRequest('*) cat one.json ;;
  *) cat file.json ;;
esac
`,
    { mode: 0o755 }
  )
}

const row = (number: number, title: string, more: object = {}) => ({
  number,
  title,
  author: { login: 'lena' },
  updatedAt: at,
  state: 'OPEN',
  isDraft: false,
  isCrossRepository: false,
  headRepositoryOwner: { login: 'acme' },
  headRefName: 'keep-connection',
  baseRefName: 'main',
  labels: { nodes: [{ name: 'speed', color: '1d76db' }] },
  latestOpinionatedReviews: { nodes: [] },
  mergeable: 'MERGEABLE',
  reviewDecision: null,
  statusCheckRollup: { state: 'SUCCESS' },
  ...more
})

const all = (nodes: unknown[]) => ({ pageInfo: {}, nodes })

const said = (login: string, body: string) => ({
  author: { login },
  viewerDidAuthor: login === 'mo',
  createdAt: at,
  body,
  isMinimized: false,
  state: 'SUBMITTED'
})

const answerViewed = (...paths: string[]) => {
  const nodes = paths.map((path) => ({ path, viewerViewedState: 'VIEWED' }))
  const files = { pageInfo: { hasNextPage: false }, nodes }
  answer('viewed', { data: { repository: { pullRequest: { files } } } })
}

const writeAnswers = () => {
  const waiting = [
    row(128, 'Keep the connection to the bank open', {
      statusCheckRollup: { state: 'FAILURE' }
    })
  ]
  const own = [
    row(131, 'Send receipts after the answer', {
      author: { login: 'mo' },
      isDraft: true,
      statusCheckRollup: { state: 'PENDING' }
    })
  ]
  answer('list', {
    data: {
      viewer: { login: 'mo' },
      waiting: { nodes: waiting },
      own: { nodes: own },
      repository: {
        pullRequests: all([
          ...waiting,
          ...own,
          row(119, 'Name the currency in every total', {
            reviewDecision: 'APPROVED'
          }),
          row(112, 'Move the prices to their own service', {
            mergeable: 'CONFLICTING'
          })
        ])
      }
    }
  })
  answer('linked', {
    data: {
      repository: {
        n128: row(128, 'Keep the connection to the bank open', {
          state: 'MERGED'
        })
      }
    }
  })
  answer('one', {
    data: {
      repository: {
        pullRequest: {
          ...row(128, 'Keep the connection to the bank open'),
          id: 'PR_128',
          viewerDidAuthor: false,
          createdAt: at,
          state: 'OPEN',
          body: `Each payment opened a **new** connection, which took 180 ms. See [the plan](https://shop.example/plan).\n\n${hostileSamples.map(({ text }) => text).join('\n\n')}`,
          headRefOid: HEAD,
          baseRefOid: BASE,
          reviewDecision: 'REVIEW_REQUIRED',
          additions: 3,
          deletions: 2,
          changedFiles: 2,
          statusCheckRollup: {
            contexts: all([
              ...['Linux', 'Types'].map((name) => ({
                __typename: 'CheckRun',
                name,
                status: 'COMPLETED',
                conclusion: 'SUCCESS',
                checkSuite: { workflowRun: { workflow: { name: 'Check' } } }
              })),
              {
                __typename: 'StatusContext',
                context: 'deploy',
                state: 'ERROR'
              }
            ])
          },
          commits: all([
            {
              commit: {
                oid: HEAD,
                messageHeadline: 'Keep the connection open',
                authoredDate: at,
                author: { name: 'Lena' }
              }
            }
          ]),
          comments: all([said('mo', 'Does it close when the app quits?')]),
          reviews: all([
            {
              author: { login: 'ada' },
              viewerDidAuthor: false,
              submittedAt: at,
              state: 'CHANGES_REQUESTED',
              body: 'One question below.'
            }
          ]),
          reviewThreads: all([
            {
              path: 'src/payment.ts',
              diffSide: 'RIGHT',
              line: 2,
              startLine: null,
              originalLine: 2,
              originalStartLine: null,
              about: { nodes: [{ diffHunk: '@@ -1,4 +1,4 @@\n export function pay() {\n-  open();\n+  reuse();' }] },
              isResolved: false,
              isOutdated: false,
              comments: all([said('ada', 'What if the bank closes it?'), said('lena', 'Then it opens a new one.')])
            }
          ])
        }
      }
    }
  })
  answer('commits', {
    count: 1,
    base: BASE,
    commits: [{ sha: HEAD, message: 'Ask once\n\nIt was slow.', is_merge: false }],
    files: []
  })
  answer('parted', { sha: BASE })
  answer(
    'files',
    ['src/payment.ts', 'README.md'].map((filename) => ({
      filename,
      status: 'modified',
      previous_filename: null,
      additions: 1,
      deletions: 1,
      hunks: [[1, 4, 1, 4]]
    }))
  )
  answerViewed('README.md')
  answer('commit', {
    message: 'Keep the connection open\n\nEach payment opened a new one.',
    parents: [BASE],
    files: [
      {
        filename: 'src/payment.ts',
        status: 'modified',
        previous_filename: null,
        additions: 1,
        deletions: 1,
        hunks: [[1, 4, 1, 4]]
      }
    ]
  })
  const file = (text: string) => ({
    text,
    byteSize: text.length,
    isTruncated: false
  })
  answer('file', {
    data: {
      repository: {
        before: file('export function pay() {\n  open();\n  ask();\n}\n'),
        after: file('export function pay() {\n  reuse(); // <img src=x onerror=alert(1)>\n  ask();\n}\n')
      }
    }
  })
}

/** Whether the lines that did not change have the same height on both sides. */
const areLinesBeside = () =>
  browser.execute(() => {
    const topOf = (side: string, words: string) =>
      [...document.querySelectorAll(`.cm-merge-${side} .cm-line`)]
        .find((line) => line.textContent.trim() === words)
        ?.getBoundingClientRect().top
    return ['ask();', '}'].every((words) => {
      const [before, after] = ['a', 'b'].map((side) => topOf(side, words))
      return before !== undefined && after !== undefined && Math.abs(before - after) < 1
    })
  })

const panel = () => $("section[aria-label='Pull requests']")

const option = (words: string) => panel().$(`.//*[@role="option"][contains(., "${words}")]`)

describe('Pull requests in the built app', () => {
  const app = new AiApp()

  const projectId = newId()

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  before(async () => {
    rmSync(GH, { recursive: true, force: true })
    mkdirSync(GH)
    rmSync(BROWSER, { force: true })
    writeAnswers()
    startEmpty()
    execFileSync('git', ['config', 'remote.origin.url', REMOTE], {
      cwd: FOLDER
    })

    await browser.switchToWindow('main')
    const id = newId()
    const name = `Workspace ${id}`
    await createProject({ workspaceId: id, workspace: name, projectId, name: 'Checkout' })
    const tracker = { workspaceId: id, projectId, id: newId() }
    await call('create_tracker', {
      tracker,
      key: 'PAY',
      details: { name: 'Shop work', usesSprints: false }
    })
    await call('create_ticket', {
      tracker,
      id: newId(),
      start: { kind: 'story', title: 'Reuse the connection', partOf: null },
      properties: [],
      spot: { beforeId: null }
    })
    await call('link_codebase', { workspaceId: id, projectId, id: newId() })
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout")]`).click()
    await showPanel('Pull requests')
  })

  it('should ask nothing until it is turned on, and then guide to gh and to signing in', async () => {
    await expect(panel()).toHaveText(expect.stringContaining('about acme/shop alone'))
    await panel().$('button*=Turn on for').click()

    await expect(panel().$('code=brew install gh')).toBeDisplayed()
    install()
    writeFileSync(`${GH}/refusal`, 'please run:  gh auth login\n')
    await panel().$('button=Look again').click()
    await expect(panel().$('h3*=gh isn’t signed in')).toBeDisplayed()
    await panel().$('button=Open the terminal').click()
    await expect($("section[aria-label='Terminal']")).toBeDisplayed()
    await $("button[aria-label='Terminal']").click()

    rmSync(`${GH}/refusal`)
    await panel().$('button=Look again').click()
    await expect(option('Keep the connection').$('[aria-label="Checks failed"]')).toBeDisplayed()
    await expect(option('Move the prices').$('[aria-label="Merge conflicts"]')).toBeDisplayed()
  })

  it('should show a pull request, and nothing in its text should act', async () => {
    await option('Keep the connection').click()

    const page = $("article[aria-label='Pull request #128']")
    await expect(page.$('h1')).toHaveText('Keep the connection to the bank open')
    await expect(page.$('span=1 of 3 checks failed')).toBeDisplayed()
    await expect(page).toHaveText(expect.stringContaining('Then it opens a new one.'))
    const found = await browser.execute(
      () =>
        document.querySelectorAll("article :is(a, img:not([alt='']), iframe, script, style, form, svg [href])").length
    )
    expect(found).toBe(0)
    expect(await browser.execute(() => (window as { hostile?: unknown }).hostile)).toBeFalsy()
  })

  it('should open a link of the web in the browser once the person presses it', async () => {
    const page = $("article[aria-label='Pull request #128']")
    await expect(page.$('p*=Each payment')).toHaveText(expect.stringContaining('the plan (shop.example)'))
    expect(existsSync(BROWSER)).toBe(false)

    await page.$('button=the plan').click()

    await browser.waitUntil(() => existsSync(BROWSER) && readFileSync(BROWSER, 'utf8') === 'https://shop.example/plan')
  })

  it('should show the changes of the file that a remark is about', async () => {
    await $("button[aria-label='Show payment.ts in Files']").click()

    await expect($("[aria-label='Files of the pull request'] [aria-selected=true]")).toHaveText(
      expect.stringContaining('payment.ts')
    )
    await browser.waitUntil(() =>
      browser.execute(() =>
        [...document.querySelectorAll('.cm-merge-b [data-change]')].some((line) =>
          line.textContent.includes('<img src=x')
        )
      )
    )
    await expect($('main img[src=x]')).not.toExist()
  })

  it('should mark a file as viewed on GitHub once the person ticks it', async () => {
    const page = $("article[aria-label='Pull request #128']")
    await expect(page).toHaveText(expect.stringContaining('1 of 2 files viewed'))
    expect(existsSync(`${GH}/marked.json`)).toBe(false)
    answerViewed('README.md', 'src/payment.ts')
    await page.$('label=Viewed').click()

    await expect(page).toHaveText(expect.stringContaining('2 of 2 files viewed'))
    await browser.waitUntil(() => existsSync(`${GH}/marked.json`))
    const { query, variables } = JSON.parse(readFileSync(`${GH}/marked.json`, 'utf8'))
    expect(query).toContain(' markFileAsViewed(')
    expect(variables).toEqual({ pullRequest: 'PR_128', path: 'src/payment.ts' })
  })

  it('should show what one commit changes, and go back to the files', async () => {
    const page = $("article[aria-label='Pull request #128']")
    await page.$('button*=Commits').click()
    await page.$('[role=option]').click()

    await expect(page).toHaveText(expect.stringContaining('Each payment opened a new one.'))
    await expect(page.$("[aria-label='Files of the commit'] [aria-selected=true]")).toHaveText(
      expect.stringContaining('payment.ts')
    )
    await expect(page.$('.cm-merge-b')).toHaveText(expect.stringContaining('reuse();'))
    await page.$('button*=Files').click()
    await expect(page.$("[aria-label='Files of the pull request'] [aria-selected=true]")).toBeDisplayed()
  })

  it('should write a comment on a line, and send nothing before the person does', async () => {
    const line = $('.cm-merge-b').$(`.//*[contains(@class, "cm-line")][contains(., "ask();")]`)
    const field = $('article textarea')
    await openMenuOf(line)
    await $(`.//*[@role="menuitem"][contains(., "Comment on the lines")]`).click()
    await expect(field).toBeFocused()
    await $('article').$('button=Cancel').click()
    await expect(field).not.toExist()

    await line.moveTo()
    await $('.cm-merge-b .cm-notes .cm-note').click()
    await expect(field).toBeFocused()
    await browser.keys('Who closes it?')
    await $('button=Add to review').click()

    await expect($('article').$('span=Not sent')).toBeDisplayed()
    await expect($('article')).toHaveText(expect.stringContaining('1 comment not sent'))
    expect(existsSync(`${GH}/sent.json`)).toBe(false)
  })

  it('should show a comment that an AI app drafted, and send nothing for it', async () => {
    await call('forget_agent', { app: 'Claude Code' })
    await call('turn_agent_access', { isOn: true })
    await app.greet('claude-code')
    // The page says what is open once it knows that apps can ask.
    await browser.pause(500)
    const read = app.do('read_pull_request', {})
    await $('[role=alertdialog]').$('button=Allow').click()
    const { head } = await read
    await app.do('comment_on_pull_request', {
      head,
      comments: [{ path: 'src/payment.ts', line: 4, text: 'No test?' }]
    })

    await expect($('.cm-merge-b')).toHaveText(expect.stringContaining('No test?'))
    await expect($('article')).toHaveText(expect.stringContaining('2 comments not sent'))
    expect(existsSync(`${GH}/sent.json`)).toBe(false)

    // The notes get higher in a narrow window, and the same lines still stand beside each other.
    const activity = $('button[aria-label=Activity]')
    for (let time = 0; time < 2; time++) {
      await activity.click()
      await browser.waitUntil(areLinesBeside)
    }
  })

  it('should lead through it by a tour that an AI app made, and begin a comment there', async () => {
    const file = 'strander-e2e-codebase/src/payment.ts'
    await app.do('create_tour', {
      project: projectId,
      title: 'One connection for all',
      text: 'It was slow.',
      pull_request: 128,
      commit: HEAD,
      base: BASE,
      steps: [
        { title: 'It is used again', text: `It [asks](strander://code/${file}#L3) after that.`, file, first_line: 2 },
        { title: 'It was opened', text: '', file, first_line: 2, is_before: true }
      ]
    })
    await $('article').$('button=Take the tour').click()

    const tour = $('[role="dialog"][aria-label="Tour of code"]')
    const focus = () =>
      browser.execute(() =>
        [...document.querySelectorAll<HTMLElement>('[role=dialog] .cm-focusLine')].map(
          (line) => `${line.dataset.change} ${line.textContent.trim()}`
        )
      )
    await expect(tour.$('button=README.md')).toBeDisplayed()
    await browser.keys('ArrowRight')
    await browser.waitUntil(async () => (await focus()).join().startsWith('removed open();,added reuse();'))
    await picture('tour-of-pull-request')
    await browser.keys('ArrowRight')
    await browser.waitUntil(async () => (await focus()).join() === 'removed open();')
    await tour.$('button[aria-label="Comment on these lines"]').click()

    await expect(tour).not.toExist()
    const field = $('article textarea')
    await expect(field).toBeDisplayed()
    expect(existsSync(`${GH}/sent.json`)).toBe(false)
    await $('article').$('button=Cancel').click()
    await expect(field).not.toExist()
  })

  it('should send the review as one, with what the person decided', async () => {
    await $('button=Send review').click()
    await $(`.//label[contains(., "Request changes")]`).click()
    await $('[role=dialog] textarea').click()
    await browser.keys('Close it first.')
    await expect($('[role=dialog]')).toHaveText(expect.stringContaining('Claude Code drafted 1 comment'))
    await $('button=Send to GitHub').click()

    await expect($('[role=dialog]')).not.toExist()
    expect(JSON.parse(readFileSync(`${GH}/sent.json`, 'utf8'))).toEqual({
      commit_id: HEAD,
      event: 'REQUEST_CHANGES',
      body: 'Close it first.',
      comments: [
        {
          path: 'src/payment.ts',
          side: 'RIGHT',
          line: 3,
          body: 'Who closes it?'
        },
        {
          path: 'src/payment.ts',
          side: 'RIGHT',
          line: 4,
          body: 'No test?'
        }
      ]
    })
    await expect($('article').$('span=Not sent')).not.toExist()
  })

  it('should show on the card of a tracker how far the linked one is', async () => {
    const page = $("article[aria-label='Pull request #128']")
    await page.$('button=Overview').click()
    await page.$('button=Link an item of a tracker').click()
    await $(`.//*[@role="menuitem"][contains(., "Reuse the")]`).click()
    await expect(page.$('button=Unlink')).toBeDisplayed()

    await page.$('button*=Reuse the connection').click()
    await $('main').$('button=Shop work').click()
    const pull = $('main button[aria-label="Pull request #128 merged"]')
    await expect(pull).toBeDisplayed()
    await pull.click()

    await expect(page).toBeDisplayed()
  })

  it('should offer a pull request after a push, and create what the person sees', async () => {
    const git = (...args: string[]) => execFileSync('git', args, { cwd: FOLDER })
    git('init', '-q', '--bare', `${GH}/remote`)
    git('config', `url.${GH}/remote.pushInsteadOf`, REMOTE)
    git('config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*')
    git('switch', '-q', '-c', 'pay-1-faster')
    git('config', 'user.name', 'Someone')
    git('config', 'user.email', 'someone@example.com')
    git('config', 'commit.gpgsign', 'false')
    git('commit', '-q', '--allow-empty', '-m', 'Ask once')
    await $('button[aria-label=Code]').click()
    await $('button[aria-label^=Push]').click()
    await $('button*=Create pull request').waitForDisplayed()
    await $('button*=Create pull request').click()

    const page = $("article[aria-label='New pull request']")
    await expect(page.$('textarea')).toHaveValue('Ask once')
    await expect(page.$('[role=textbox][aria-label=Description]')).toHaveText('It was slow.')
    await expect(page).toHaveText(expect.stringContaining('PAY-1 Reuse the connection'))
    expect(existsSync(`${GH}/created.json`)).toBe(false)
    await page.$('button=Create as draft').click()

    await expect(page).not.toExist()
    await expect($("article[aria-label='Pull request #128']")).toBeDisplayed()
    expect(JSON.parse(readFileSync(`${GH}/created.json`, 'utf8'))).toEqual({
      title: 'Ask once',
      body: 'It was slow.',
      head: 'acme:pay-1-faster',
      base: 'main',
      draft: true
    })
    await $("button[aria-label='Pull requests']").click()
  })

  it('should close its tabs and ask nothing more once it is turned off', async () => {
    await panel().$('button[aria-label=More]').click()
    await $(`.//*[@role="menuitem"][contains(., "Turn off for")]`).click()

    await expect(panel().$('button*=Turn on for')).toBeDisplayed()
    await expect($("button[aria-label^='Close #128']")).not.toExist()
    expect(existsSync(`${GH}/gh`)).toBe(true)
  })
})
