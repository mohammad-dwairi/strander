import { $, $$, browser, expect } from '@wdio/globals'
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

const dialog = () => $('[role=dialog]')

const labelled = (label: string) => $(`button[aria-label="${label}"]`)

/** Shows the actions of a group in the dialog. */
const showGroup = (name: string) => dialog().$('nav[aria-label=Groups]').$(`button=${name}`).click()

const openKeymap = async () => {
  await labelled('Settings').click()
  await $(`.//*[@role="menuitem"][contains(., "Keyboard shortcuts")]`).click()
  await dialog().waitForExist()
}

describe('the keyboard shortcuts in the built app', () => {
  const workspaceId = newId()
  const name = `Keys ${workspaceId}`
  const enterProject = async () => {
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $('nav[aria-label=Tabs]').waitForExist()
  }

  before(async () => {
    await browser.switchToWindow('main')
    const projectId = newId()
    await call('create_workspace', { id: workspaceId, name })
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name: 'Checkout speed', description: '' },
      colour: 'blue'
    })
    await call('create_item', {
      workspaceId,
      projectId,
      id: newId(),
      folderId: null,
      details: {
        title: 'Raft',
        content: { kind: 'document', text: 'One leader.', screens: 'headings' }
      }
    })
    await browser.execute(() => localStorage.clear())
    await reload()
    await enterProject()
  })

  // The other files are to find the first keys again.
  after(async () => {
    await browser.execute(() => localStorage.clear())
    await reload()
  })

  it('should give the contents other keys, which stay after the page is loaded again', async () => {
    const contents = $('section[aria-label=Contents]')
    await contents.waitForExist()
    await browser.keys(['Meta', '1'])
    await contents.waitForExist({ reverse: true })

    await openKeymap()
    await showGroup('Panels')
    await labelled('Add keys for Contents').click()
    await browser.keys(['Meta', 'Shift', 'y'])
    await labelled('Remove ⇧⌘Y from Contents').waitForExist()
    await labelled('Remove ⌘1 from Contents').click()
    await browser.keys(['Escape'])
    await dialog().waitForExist({ reverse: true })

    await browser.keys(['Meta', 'Shift', 'y'])
    await contents.waitForExist()
    await reload()
    await enterProject()
    await browser.keys(['Meta', '1'])
    await expect(contents).toBeExisting()
    await browser.keys(['Meta', 'Shift', 'y'])
    await contents.waitForExist({ reverse: true })
    await browser.keys(['Meta', 'Shift', 'y'])
    await contents.waitForExist()
  })

  it('should close the tab on screen with ⌘W, and leave the window open', async () => {
    await $(`.//*[@role="row"][contains(., "Raft")]`).click()
    const tab = $('nav[aria-label=Tabs]').$('button*=Raft')
    await tab.waitForExist()
    await browser.keys(['Meta', 'w'])
    await tab.waitForExist({ reverse: true })
    await expect($('nav[aria-label=Tabs]')).toBeExisting()
  })

  it('should list every action with room for its keys', async () => {
    await openKeymap()
    const rows = $$('[role=dialog] li')
    let listed = 0
    for (const group of await dialog().$('nav[aria-label=Groups]').$$('button').getElements()) {
      await group.click()
      listed += await rows.length
      const isCut = await browser.execute(() =>
        [...document.querySelectorAll('[role=dialog] li')].some((row) => row.scrollWidth > row.clientWidth)
      )
      expect(isCut).toBe(false)
    }
    expect(listed).toBeGreaterThan(90)
  })
})
