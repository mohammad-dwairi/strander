import { $, $$, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { enter } from './enter'
import { picture } from './picture'
import { reload } from './reload'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  )

interface Board {
  readonly tracker: { readonly columns: readonly { readonly id: string }[] }
  readonly sprints: readonly { readonly id: string; readonly revision: number }[]
}

/** A day by its distance from today, by the clock of this computer. */
const dayIn = (days: number) => {
  const now = new Date()
  const day = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + days))
  return day.toISOString().slice(0, 10)
}

describe('the page of a workspace in the built app', () => {
  const workspaceId = newId()
  const workspace = `Studio ${workspaceId}`
  const projects = [
    { id: newId(), name: 'Checkout', description: 'Everybody can pay within 400 ms.' },
    { id: newId(), name: 'Mobile app', description: 'The shop in a pocket, also without a network.' },
    { id: newId(), name: 'Help center', description: '' }
  ]
  const part = (name: string) => $(`main section[aria-label='${name}']`)
  const cards = () => $$('main [role=listbox][aria-label=Projects] [role=option]')
  const press = (name: string) => $(`main button[aria-label='${name}']`).click()
  const arrange = async () => {
    await $('button[aria-label=Settings]').click()
    await $("//*[@role='menuitem'][. = 'Arrange this page…']").click()
  }
  const done = () => $('main').$('button=Done').click()
  const order = () =>
    browser.execute(() =>
      [...document.querySelectorAll<HTMLElement>('main [data-part]')].map(({ dataset }) => dataset.part)
    )

  before(async () => {
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: workspace })
    for (const { id, name, description } of projects) {
      await call('create_project', { workspaceId, id, details: { name, description } })
    }
    const tracker = { workspaceId, projectId: projects[0].id, id: newId() }
    await call('create_tracker', {
      ...{ tracker, key: 'PAY' },
      details: { name: 'Payments', usesSprints: true }
    })
    const {
      tracker: { columns },
      sprints
    } = (await call('read_board', { tracker })) as Board
    const [{ id, revision }] = sprints
    const sprint = { name: 'sprint', value: id }
    const done = { name: 'column', value: columns.at(-1)!.id }
    for (const [title, properties] of [
      ['Price the basket in one request', [sprint, done]],
      ['Send receipts', [sprint, done]],
      ['Ask the bank only once', [sprint]],
      ['The total is wrong', [sprint, { name: 'due', value: dayIn(-1) }]],
      ['Refund an order', []]
    ] as const) {
      await call('create_ticket', {
        ...{ tracker, id: newId(), properties, spot: { beforeId: null } },
        start: { kind: 'task', title, partOf: null }
      })
    }
    await call('start_sprint', {
      ...{ tracker, id, revision },
      details: { goal: '', days: { first: dayIn(-4), last: dayIn(5) } }
    })
    await reload()
    await enter(workspace)
  })

  it('should say how each project goes, and draw what was done', async () => {
    await expect(cards()).toBeElementsArrayOfSize(3)
    await expect($("//main//*[@role='option'][contains(., 'Checkout')]")).toHaveText(
      expect.stringContaining('2 of 5 done')
    )
    await expect(part('Activity by day')).toHaveText(expect.stringContaining('changes, all of today'))
    await expect(part('Activity by day').$('[data-says][data-step="4"]')).toBeDisplayed()
    await expect(part('Tickets finished')).toBeDisplayed()
    await expect(part('Sprint progress')).toHaveText(expect.stringContaining('of 4 left'))
    await expect(part('Sprint progress')).toHaveText(expect.stringContaining('Sprint 1 of Checkout'))
    await picture('workspace-page')
  })

  it('should keep every part in its column in the smallest window, with both panels beside it', async () => {
    const { width, height } = await browser.getWindowSize()
    await browser.setWindowSize(960, 600)
    await browser.waitUntil(async () => (await browser.execute(() => window.innerWidth)) <= 960)
    await expect($(`section[aria-label='${workspace}']`)).toBeDisplayed()
    await expect($('section[aria-label=Activity]')).toBeDisplayed()

    const [column, ...parts] = await browser.execute(
      (names) =>
        ['[role=listbox][aria-label=Projects]', ...names.map((name) => `section[aria-label='${name}']`)].map(
          (one) => document.querySelector(`main ${one}`)!.getBoundingClientRect().right
        ),
      ['Activity by day', 'Tickets finished', 'Sprint progress']
    )
    await part('Tickets finished').scrollIntoView({ block: 'center' })
    await picture('workspace-page-narrow')
    await browser.setWindowSize(width, height)
    for (const right of parts) {
      expect(right).toBeLessThanOrEqual(column + 0.5)
    }
  })

  it('should show what was done on a day at the right, until the person wants all of it', async () => {
    const panel = () => $('section[aria-label=Activity]')
    await part('Activity by day').$('[role=option]:not([aria-disabled=true])').click()
    await expect(panel()).toHaveText(expect.stringContaining('Only today'))
    await expect(panel()).toHaveText(expect.stringContaining('Send receipts'))
    await expect(part('Activity by day').$('[aria-selected=true]')).toExist()
    await picture('activity-of-a-day')

    await panel().$('button=Show all').click()
    await expect(part('Activity by day').$('[aria-selected=true]')).not.toExist()
  })

  it('should keep how the person arranged it, also after a new start, and what is off the page', async () => {
    await arrange()
    await press('Take Activity off this page')
    await $("main button[aria-label='Move Projects with the arrow keys']").click()
    await browser.keys('ArrowDown')
    await picture('workspace-page-arranging')
    await done()
    // Below them was only what waits for the person, and now they share that row with it.
    await expect($('main [data-part=needs][data-size=medium]')).toBeDisplayed()
    await expect(part('Activity by day')).not.toExist()

    await reload()
    await enter(workspace)
    await expect($('main [data-part=projects][data-size=medium]')).toBeDisplayed()
    await expect(part('Activity by day')).not.toExist()

    await arrange()
    await press('Put Activity back on this page')
    await $('main').$('button=Reset').click()
    await done()
    await expect($('main [data-part=projects][data-size=large]')).toBeDisplayed()
    await expect(part('Activity by day')).toBeDisplayed()
  })

  it('should move a part to where the pointer lets go of it', async () => {
    await arrange()
    const before = await order()
    const from = $('main [data-part=continue] header button[aria-label^=Move]')
    await from.scrollIntoView({ block: 'center' })
    const to = $('main [data-part=needs]')
    const { x, y } = await to.getLocation()
    await browser
      .action('pointer')
      .move({ origin: from })
      .down()
      .move({ origin: from, x: 10, y: 10, duration: 100 })
      .move({ x: Math.round(x) + 20, y: Math.round(y) + 90, duration: 400 })
      .pause(200)
      .up()
      .perform()

    await browser.waitUntil(async () => (await order()).indexOf('continue') < (await order()).indexOf('needs'))
    expect(await order()).toHaveLength(before.length)
    await $('main').$('button=Reset').click()
    await browser.waitUntil(async () => (await order()).join() === before.join())
    await done()
  })

  it('should lead to a ticket whose day is over', async () => {
    await $("main ul[aria-label='Needs you']").$('button*=The total is wrong').click()

    await expect($('main')).toHaveText(expect.stringContaining('PAY-4'))
  })
})
