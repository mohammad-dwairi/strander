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
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  )

describe('projects that are open in the built app', () => {
  const workspaceId = newId()
  const workspace = `Workspace ${workspaceId}`
  const names = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'].map((name) => `${name} ${newId()}`)
  const tab = (name: string) => $("nav[aria-label='Open projects']").$(`button*=${name}`)
  const title = () => $('main h1')
  /** The workspace at the start of the tray, which leads to its page. */
  const lead = () => $("header button[aria-label$='go to its page']")
  /** The arrow at the end of the open projects. */
  const arrow = () => $("header button[aria-label^='Choose a project']")

  /** The page names the ones that were open last, and leads to the rest. */
  const open = async (name: string) => {
    await $('main').$(`button=All ${names.length} projects`).click()
    await expect(title()).toHaveText('Projects')
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await expect(title()).toHaveText(name)
  }

  before(async () => {
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: workspace })
    for (const name of names) {
      await call('create_project', {
        workspaceId,
        id: newId(),
        details: { name, description: '' },
        colour: 'blue'
      })
    }
    await reload()
    await enter(workspace)
  })

  it('should each have a tab, also on the page of the workspace and after a new start', async () => {
    const [first, second] = names
    for (const name of [first, second]) {
      await open(name)
      await lead().click()
      await expect(title()).toHaveText(workspace)
      await expect(tab(name)).toBeDisplayed()
    }

    await reload()
    await enter(workspace)

    await tab(first).click()
    await expect(title()).toHaveText(first)
    await $(`button[aria-label='Close ${first}']`).click()
    await expect(tab(first)).not.toExist()
    await expect(title()).toHaveText(second)
  })

  it('should say what to begin with, and what changed last once there is something', async () => {
    const page = $('main')
    await expect(page.$('p*=Nothing is in this project yet')).toBeDisplayed()

    await page.$('button*=Canvas').click()
    await $('[role=dialog] input:not([type=radio])').setValue('The flow')
    await $('button=Create canvas').click()
    await expect($('[role=dialog]')).not.toExist()
    await $("//*[@role='row'][contains(., 'Overview')]").click()

    await expect(page.$("ul[aria-label='Changed last']")).toHaveText(/The flow\s*You, /)
    await expect(page.$('p*=No trackers yet')).toBeDisplayed()
  })

  it('should go into the arrow when they find no room, but never the one on screen', async () => {
    const { width, height } = await browser.getWindowSize()
    const [first] = names
    for (const name of names) {
      await lead().click()
      await expect(title()).toHaveText(workspace)
      await open(name)
    }

    await browser.setWindowSize(960, 600)
    await expect(arrow()).toHaveAttribute('aria-label', expect.stringMatching(/, [1-9] more open$/))
    await expect(tab(names[5])).toBeDisplayed()
    await expect(tab(first)).not.toBeDisplayed()
    // Something stays empty beside it, to move the window by.
    const empty = await browser.execute(() => {
      const box = (label: string) =>
        document.querySelector(`header button[aria-label${label}]`)!.getBoundingClientRect()
      return box("='Search'").left - box("^='Choose a project'").right
    })
    expect(empty).toBeGreaterThanOrEqual(56)

    await arrow().click()
    await $(`//*[@role='menuitem'][contains(., '${first}')]`).click()
    await expect(title()).toHaveText(first)
    await expect(tab(first)).toBeDisplayed()
    await browser.setWindowSize(width, height)
  })
})
