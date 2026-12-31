import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { enter } from './enter'
import { reload } from './reload'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

/** Calls a command as the page does. */
const call = <Result>(command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  ) as Promise<Result>

/** The files that the build of these tests chooses, where the person would in the dialogs of the system. */
const FILES = '/tmp/strander-e2e-files'

const SAVED = `${FILES}/saved/run.command`

interface Board {
  readonly tracker: { readonly columns: readonly { readonly id: string }[] }
  readonly sprints: readonly { readonly id: string }[]
  readonly tickets: readonly {
    readonly id: string
    readonly columnId: string
    readonly parentId: string | null
  }[]
}

describe('a tracker in the built app', () => {
  const workspaceId = newId()
  const projectId = newId()
  const workspace = `Workspace ${workspaceId}`
  const name = `Project ${projectId}`
  const tracker = { workspaceId, projectId, id: newId() }
  const itemId = newId()
  const [cards, refunds, code] = [newId(), newId(), newId()]
  const title = 'Ask for the code <img src=x onerror=alert(1)>'
  const board = () => call<Board>('read_board', { tracker })
  /** The tab on screen, when it has that name. */
  const tab = (name: string) => $(`//nav//button[@aria-current='page'][contains(., '${name}')]`)
  const card = () => $(`main [data-ticket-id='${code}']`)
  const cell = (lane: string, column: number) => $(`//section[@aria-label='${lane}']//*[@data-target][${column}]`)

  before(async () => {
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await call('create_workspace', { id: workspaceId, name: workspace })
    // With a second one there is a choice to make, also when no other test ran before.
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name, description: '' },
      colour: 'blue'
    })
    await call('create_tracker', {
      tracker,
      key: 'PAY',
      details: { name: 'Payments', usesSprints: true }
    })
    const { sprints } = await board()
    const create = (id: string, kind: string, title: string, properties: readonly object[] = []) =>
      call('create_ticket', {
        tracker,
        id,
        start: { kind, title, partOf: null },
        properties,
        spot: { beforeId: null }
      })
    await create(cards, 'epic', 'Pay by card')
    await create(refunds, 'epic', 'Refunds')
    const sprint = { name: 'sprint', value: sprints[0].id }
    await create(code, 'task', title, [sprint, { name: 'epic', value: cards }])
    await create(newId(), 'bug', 'The total is wrong', [sprint, { name: 'epic', value: refunds }])
    await call('create_item', {
      workspaceId,
      projectId,
      id: itemId,
      folderId: null,
      details: {
        title: 'How cards are stored',
        content: { kind: 'document', text: 'Never as a whole.', screens: 'headings' }
      }
    })
    await call('link_ticket', {
      tracker,
      ticketId: code,
      itemId,
      isLinked: true
    })
    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
  })

  it('should have a space of its own at the left, and start a sprint in it', async () => {
    const button = $('button[aria-label=Trackers]')
    await button.waitForDisplayed()
    // Strander keeps whether the panel is shown, also from one run of these tests to the next.
    if ((await button.getAttribute('aria-pressed')) === 'false') {
      await button.click()
    }
    await $('section[aria-label=Trackers]').$('button*=Payments').click()
    await expect($('main h1')).toHaveText('Payments')
    await expect($('section[aria-label=Contents]')).not.toBeExisting()
    await $('button=Start sprint').click()
    await $('[role=dialog] button[type=submit]').click()
    await expect($("section[aria-label='Sprint 1']")).toHaveText(expect.stringContaining('0 of 2 items'))
    await expect(card()).toHaveText(expect.stringContaining(title))
  })

  it('should give a card the column and the epic that it is dropped on', async () => {
    await $("button[aria-label^='Swimlanes']").click()
    await $("//*[starts-with(@role, 'menuitem')][. = 'Epic']").click()
    const from = await card()
    const to = await cell('Refunds', 2)
    await to.waitForDisplayed()
    // A move after the press is a drag only while the driver holds the button, so all of it is one action.
    await browser
      .action('pointer')
      .move({ origin: from })
      .down()
      .move({ origin: from, x: 20, y: 10 })
      .pause(50)
      .move({ origin: to })
      .pause(50)
      .up()
      .perform()
    await expect(cell('Refunds', 2).$(`[data-ticket-id='${code}']`)).toBeExisting()
    // What is on screen is what is kept.
    await browser.waitUntil(async () => {
      const {
        tracker: { columns },
        tickets
      } = await board()
      const ticket = tickets.find(({ id }) => id === code)
      return ticket?.parentId === refunds && ticket.columnId === columns[1].id
    })
  })

  it('should keep every card as large, whatever it holds and whatever is open beside the board', async () => {
    const sizes = () =>
      browser.execute(() =>
        [...document.querySelectorAll('main [data-ticket-id]')].map((one) => {
          const { width, height } = one.getBoundingClientRect()
          return `${Math.round(width)} by ${Math.round(height)}`
        })
      )
    await expect(card()).toBeDisplayed()
    expect(new Set(await sizes())).toEqual(new Set(['224 by 125']))
    await card().click()
    await expect($("section[aria-label='PAY-3']")).toBeDisplayed()
    expect(new Set(await sizes())).toEqual(new Set(['224 by 125']))
    await $("section[aria-label='PAY-3'] button[aria-label=Close]").click()
  })

  it('should open a card beside the board and in a tab, and lead to what is linked and back', async () => {
    await card().click()
    await expect($("section[aria-label='PAY-3'] > header h2")).toHaveText('PAY-3')
    await $("button[aria-label='Open in a tab']").click()
    await expect(tab('PAY-3')).toBeDisplayed()
    // They stay hidden when somebody hid them before.
    if (!(await $('section[aria-label=Details]').isExisting())) {
      await $('button[aria-label=Details]').click()
    }
    await $('section[aria-label=Details]').$('button*=How cards are stored').click()
    // Only the person changes the panel at the left.
    await expect($('section[aria-label=Trackers]')).toBeDisplayed()
    await $('section[aria-label=Details]').$('button*=PAY-3').click()
    await expect(tab('PAY-3')).toBeDisplayed()
  })

  it('should attach files, open one, save a program instead, and delete it', async () => {
    rmSync(FILES, { recursive: true, force: true })
    mkdirSync(`${FILES}/saved`, { recursive: true })
    writeFileSync(`${FILES}/Offer.pdf`, '%PDF-')
    writeFileSync(`${FILES}/run.command`, '#!/bin/sh\n')
    const files = $('section[aria-label=Attachments]')

    await files.$('button=Attach files').click()
    await files.$("button[aria-label='Open Offer.pdf']").click()
    await files.$("button[aria-label='Save a copy of run.command']").click()
    await browser.waitUntil(() => existsSync(SAVED))
    expect(readFileSync(SAVED, 'utf8')).toBe('#!/bin/sh\n')
    await expect($('[role=alert]')).not.toBeExisting()

    // What the person chose can go: Strander has a copy.
    rmSync(FILES, { recursive: true })
    await files.$("button[aria-label='Open Offer.pdf']").click()
    await files.$('li:last-child button[aria-label=More]').click()
    await $("//*[@role='menuitem'][contains(., 'Delete')]").click()
    await $('button=Delete file').click()
    await expect(files.$("button[aria-label='Save a copy of run.command']")).not.toBeExisting()
    await expect(files.$("button[aria-label='Open Offer.pdf']")).toBeDisplayed()
    await expect($('[role=alert]')).not.toBeExisting()
  })
})
