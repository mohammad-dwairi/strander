import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { AiApp } from './ai-app'
import { call } from './core'
import { enter } from './enter'
import { showPanel } from './panels'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

describe('an AI app that uses the built app', () => {
  const workspaceId = newId()
  const projectId = newId()
  const documentId = newId()
  const name = `Agents ${workspaceId}`
  const app = new AiApp()
  const activity = () => $("section[aria-label='Activity']")
  const card = () => $("section[aria-label='Claude Code']")
  const readItem = async (id: string) =>
    ((await app.do('read_items', { ids: [id] })).items as Record<string, unknown>[])[0]

  before(async () => {
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await createProject({ workspaceId, workspace: name, projectId })
    const text =
      '## Approach\n\nMake the calls once, together.\n\n## Steps\n\n- [ ] Price the basket\n- [ ] Look up taxes'
    const content = { kind: 'document', text, screens: 'headings' }
    await call('create_item', {
      ...{ workspaceId, projectId, id: documentId, folderId: null },
      details: { title: 'Answer in under 400 ms', content }
    })
    await call('turn_agent_access', { isOn: false })
    await call('forget_agent', { app: 'Claude Code' })
    await reload()
    await enter(name)
    await $('main').$("//*[@role='option'][contains(., 'Checkout speed')]").click()
    await showPanel('Contents')
    await $("//*[@role='row'][contains(., 'Answer in under 400 ms')]").click()
  })

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  it('should be let in by the person, once AI access is on', async () => {
    await $('header button[aria-label=Settings]').click()
    await $("//*[@role='menuitem'][contains(., 'AI access')]").click()
    await $("//label[.//*[@role='switch']]").click()
    await picture('access')
    await $('button=Done').click()
    await showPanel('AI apps')
    await $("section[aria-label='AI apps']").$('button=Claude Desktop').click()
    await $('button=Open in Claude Desktop').click()
    await expect($("section[aria-label='AI apps'] [role=status]")).toHaveText('Waiting for Claude Desktop')
    await picture('extension')
    await $("section[aria-label='AI apps']").$('button[aria-label=Back]').click()
    await $("section[aria-label='AI apps']").$('button=Claude Code').click()
    await $('button=Show command').click()
    await expect($('code')).toHaveText(expect.stringMatching(/^claude mcp add .* strander[a-z-]*-e2e -- /))
    await picture('connect')

    await app.greet('claude-code')
    const context = app.do('get_context', {})
    await expect($('[role=alertdialog] h2')).toHaveText('Let “Claude Code” use Strander?')
    await picture('approval')
    await $('button=Allow').click()

    expect(JSON.stringify(await context)).toContain(documentId)
    // The app has its answer before the page took the question away, and keys do nothing behind that.
    await $('[role=alertdialog]').waitForExist({ reverse: true })
  })

  it('should be told nothing of a project that the person closes to AI', async () => {
    const panel = () => $("section[aria-label='AI apps']")
    const toggle = () => $("//label[contains(., 'AI can use Checkout speed')]")
    await showPanel('AI apps')
    await app.do('report_status', { status: 'working', summary: 'Reads the steps.', about: documentId })
    await toggle().click()
    await expect(panel()).toHaveText(expect.stringContaining('Can’t use Checkout speed'))
    await picture('closed')
    expect(JSON.stringify(await app.do('get_context', {}))).not.toContain(documentId)

    await panel().$('button=All projects…').click()
    await picture('projects')
    await $('button=Done').click()
    await toggle().click()
    await expect(panel()).toHaveText(expect.stringContaining('Working'))
    expect(JSON.stringify(await app.do('get_context', {}))).toContain(documentId)
  })

  it('should be told of each window as long as it is open', async () => {
    const isTold = (says: (context: Record<string, unknown>) => boolean) =>
      browser.waitUntil(async () => says(await app.do('get_context', {})))
    await browser.keys(['Shift', 'F4'])
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2)
    await isTold(({ other_windows }) => Array.isArray(other_windows) && other_windows.length === 1)

    await browser.switchToWindow('window-2')
    await call('end_window', {}).catch(() => {})
    await browser.switchToWindow('main')
    await isTold((context) => !('other_windows' in context) && JSON.stringify(context).includes(documentId))
  })

  it('should be seen while it writes, and have that undone', async () => {
    const document = await readItem(documentId)
    await app.do('report_status', {
      ...{ status: 'working', summary: 'Adds the open connection.' },
      about: documentId
    })
    await app.do('change_document', {
      ...{ id: documentId, revision: document.revision },
      replace: [{ find: '- [ ] Look up taxes', with: '- [ ] Keep one connection open.\n- [ ] Look up taxes' }]
    })

    const written = $('main article [data-marked]')
    await expect(written).toHaveText('Keep one connection open.')
    await expect($('main article')).toHaveText(expect.stringContaining('Claude Code wrote here'))
    await expect(card()).toHaveText(expect.stringContaining('Working'))
    await picture('working')
    await showPanel('Activity')
    await activity().$("button[aria-label^='Show changes']").click()
    await expect($("//section[@aria-label='After']")).toHaveText(expect.stringContaining('Added'))
    await picture('changes')
    await activity().$("button[aria-label^='Undo']").click()
    await expect(activity().$("button[aria-label^='Redo']")).toBeDisplayed()

    await $('nav[aria-label=Tabs]').$('button=Answer in under 400 ms').click()
    await expect(written).not.toBeExisting()
  })

  it('should say on the card of a ticket that it moved it', async () => {
    const tracker = { workspaceId, projectId, id: newId() }
    await call('create_tracker', {
      ...{ tracker, key: 'PAY' },
      details: { name: 'Payments', usesSprints: false }
    })
    await app.do('create_ticket', {
      ...{ tracker: tracker.id, kind: 'story', priority: 'high' },
      title: 'Price the whole basket in one request',
      criteria: ['One request for each basket']
    })
    await app.do('change_ticket', { ticket: 'PAY-1', column: 'Doing' })

    const entry = activity().$('button*=Moved PAY-1 to Doing')
    await entry.waitForDisplayed()
    await $('button[aria-label=Trackers]').click()
    await $('section[aria-label=Trackers]').$('button*=Payments').click()
    await expect($('main li [role=img][aria-label^="Moved by Claude Code"]')).toBeDisplayed()
    await browser.execute(() => (document.documentElement.dataset.theme = 'light'))
    await picture('ticket-light')
    await browser.execute(() => (document.documentElement.dataset.theme = 'dark'))
    await $('button[aria-label=Contents]').click()
  })

  it('should suggest an answer to a question, which the person alone decides', async () => {
    const question = {
      ...{ project: projectId, question: 'How long may a price stay the same?', labels: ['prices'] },
      answers: [
        { answer: 'One hour', means: 'A wrong price is gone after an hour.' },
        { answer: 'A day', means: 'Nothing changes.' }
      ],
      suggestion: { answer: 'One hour', why: 'The server has room for it.' }
    }
    const { id } = await app.do('add_question', question)

    await showPanel('Questions')
    const panel = $('section[aria-label=Questions]')
    await panel.$('button*=Claude Code suggests: One hour').click()
    await expect($('main [role=radiogroup]')).toHaveText(expect.stringContaining('The server has room for it.'))
    await picture('question-suggested')
    await $('main [role=radiogroup]').$('label*=One hour').click()
    await $('main').$('button=Decide').click()
    await expect($('main section[aria-label=Decision]')).toBeDisplayed()

    const { decided } = await app.do('read_question', { project: projectId, question: id })
    expect(JSON.stringify(decided)).toContain('One hour')
    await showPanel('Activity')
  })

  it('should draw on a canvas that is open, and have that undone', async () => {
    const { id } = await app.do('create_canvas', {
      ...{ project: projectId, title: 'How checkout works' },
      diagram: [
        'flowchart TD',
        '  basket[Price the basket] --> paid{Paid?}',
        '  paid -->|no| again[Try once more] --> paid'
      ].join('\n')
    })
    await $("//*[@role='row'][contains(., 'How checkout works')]").click()
    const parts = $$('main div[role=group][data-part]')
    await expect(parts).toBeElementsArrayOfSize(3)

    // What it changes right after it created something is a part of that in the list, and this is not.
    await app.do('create_folder', { project: projectId, name: 'Diagrams' })
    const read = await readItem(id as string)
    const paid = (read.parts as { id: string; text: string }[]).find(({ text }) => text === 'Paid?')!
    await app.do('change_canvas', {
      ...{ id, revision: read.revision },
      add_parts: [
        { key: 'after', kind: 'group', text: 'After the answer' },
        ...['Send the receipt', 'Tell the store'].map((text, at) => ({
          ...{ key: `step${at}`, kind: 'process', text, group: 'after' },
          color: 'green'
        }))
      ],
      add_lines: [
        { from: paid.id, to: 'step0', label: 'yes' },
        { from: 'step0', to: 'step1' }
      ]
    })

    await expect(parts).toBeElementsArrayOfSize(6)
    const marked = $$('main div[role=group][data-part][data-agent]')
    await expect(marked).toBeElementsArrayOfSize(3)
    for (const one of await marked.getElements()) {
      await expect(one).toHaveText(expect.stringContaining('Claude Code, just now'))
    }
    await picture('canvas')
    await browser.execute(() => (document.documentElement.dataset.theme = 'light'))
    await picture('canvas-light')
    await browser.execute(() => (document.documentElement.dataset.theme = 'dark'))
    await activity().$("button[aria-label^='Show changes']").click()
    await expect($$("section[aria-label='After']")[0]).toHaveText(expect.stringContaining('Step: Send the receipt'))
    await picture('canvas-changes')
    await activity().$("button[aria-label^='Undo: Changed'][aria-label$='How checkout works']").click()
    await expect(activity().$("button[aria-label^='Redo'][aria-label$='How checkout works']")).toBeDisplayed()
    await $('nav[aria-label=Tabs]').$('button=How checkout works').click()
    await expect(parts).toBeElementsArrayOfSize(3)
    await expect(marked).toBeElementsArrayOfSize(0)
  })

  it('should get the answer of the person', async () => {
    const answer = app.do('ask_person', {
      question: 'How often should checkout try again after a timeout?',
      choices: ['Once', 'Twice, with a pause between', 'Never']
    })
    await $("button[aria-label='AI apps, 1 waiting for you']").waitForDisplayed()
    await showPanel('AI apps')
    const choice = card().$('button=Twice, with a pause between')
    await choice.waitForDisplayed()
    await picture('question')
    await choice.click()

    expect((await answer).answer).toBe('Twice, with a pause between')

    const summary = 'Added a step for the open connection.'
    await app.do('report_status', { status: 'finished', summary })
    await expect(card()).toHaveText(expect.stringContaining('Finished'))
    await picture('finished')
  })

  it('should show a team at work on a tracker that it created', async () => {
    const { id, columns } = await app.do('create_tracker', {
      ...{ project: projectId, name: 'Payments', key: 'TEAM' },
      uses_sprints: false
    })
    for (const title of ['Pay by card', 'Send receipts', 'Refund an order']) {
      await app.do('create_ticket', { tracker: id, kind: 'task', title })
    }
    await app.do('claim_ticket', { ticket: 'TEAM-1', agent: 'Builder' })
    await app.do('claim_ticket', { ticket: 'TEAM-2', agent: 'Tester' })
    await showPanel('Activity')
    await activity().$("//button[contains(., 'Payments')][contains(., 'Created')]").click()

    await expect($('main').$('button*=Pay by card')).toHaveText(expect.stringContaining('Claude Code (Builder)'))
    await showPanel('AI apps')
    await expect($("section[aria-label='Claude Code (Tester)']")).toBeDisplayed()
    await picture('team')
    const done = (columns as { name: string }[]).at(-1)!.name
    await app.do('change_ticket', {
      ...{ ticket: 'TEAM-1', column: done, agent: 'Builder' }
    })
    await expect($(`main ul[aria-label='${done}']`).$('button*=Pay by card')).toBeDisplayed()
  })
})
