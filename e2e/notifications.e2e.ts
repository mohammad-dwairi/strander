import { existsSync, readFileSync, rmSync } from 'node:fs'
import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { goHome } from './enter'
import { picture } from './picture'

/** Where this build says what it would have shown, `src-tauri/src/notifications.rs`. */
const SHOWN = '/tmp/strander-e2e-notifications.json'

interface Notification {
  readonly title: string
  readonly body: string
}

const shown = (): Notification[] =>
  existsSync(SHOWN) ? (JSON.parse(readFileSync(SHOWN, 'utf8')) as Notification[]) : []

describe('the notifications of the built app', () => {
  const text = `Call the bank ${newId()}`
  const choose = (name: string) => $(`//*[@role='menuitem'][contains(., '${name}')]`).click()
  const row = () => $('main').$(`//li[contains(., '${text}')]`)

  before(async () => {
    rmSync(SHOWN, { force: true })
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await goHome()
  })

  it('should tell of a reminder at its time, once, and leave it there', async function () {
    // It is told at the start of a minute.
    this.timeout(270_000)
    const soon = () => new Date(Date.now() + 60_000 + 15_000)
    // A time is one of today, so just before midnight the one that is meant would be over already.
    await browser.waitUntil(() => soon().getDate() === new Date().getDate(), { timeout: 80_000, interval: 1000 })
    const line = $("input[placeholder='Write something down']")
    await line.setValue(text)
    await $('button=Remind me').click()
    await choose('Set a time…')
    const inTwo = soon()
    const time = [inTwo.getHours(), inTwo.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':')
    await $('[role=dialog] input').setValue(time)
    await picture('reminder-time')
    await $('[role=dialog]').$('button=Set time').click()
    await browser.waitUntil(() => line.isFocused())
    await browser.keys('Enter')
    await row().waitForDisplayed()
    await expect(row()).toHaveText(expect.stringContaining(time))
    await picture('reminder-with-a-time')

    const told = () => shown().filter(({ body }) => body === text)
    await browser.waitUntil(() => told().length > 0, {
      ...{ timeout: 150_000, interval: 1000 }
    })

    expect(told()).toHaveLength(1)
    expect(told()[0].title).toBe('Reminder')
    await expect(row()).toBeDisplayed()
  })

  it('should say when a new reminder will notify', async () => {
    // Another test can have left another panel there.
    const contents = $('button[aria-label=Contents]')
    if ((await contents.getAttribute('aria-pressed')) !== 'true') {
      await contents.click()
    }
    await $('section[aria-label=Home] button[aria-label=New]').click()
    await choose('Reminder')
    const dialog = $('[role=dialog]')
    await dialog.waitForDisplayed()
    const says = (words: string) => expect(dialog).toHaveText(expect.stringContaining(words))
    await dialog.$("input[placeholder='14:30']").setValue('0:00')
    await says('This time is over')
    await picture('new-reminder')
    await dialog.$('button=Cancel').click()
    await dialog.waitForDisplayed({ reverse: true })
  })

  it('should offer the two switches in the menu of the gear', async () => {
    const open = async () => {
      await $('button[aria-label^=Settings]').click()
      await choose('Notifications')
      const agents = $("//*[@role='menuitem'][contains(., 'AI apps that wait')]")
      await agents.waitForDisplayed()
      return agents
    }
    const agents = await open()
    await expect(agents.$('svg')).toExist()
    await picture('notifications-menu')
    await agents.click()
    await expect((await open()).$('svg')).not.toExist()
    await choose('AI apps that wait')
  })
})
