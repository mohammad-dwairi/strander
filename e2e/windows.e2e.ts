import { $, $$, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { enter, goHome } from './enter'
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

const heading = () => $('main h1')

const text = () => $('main [contenteditable=true]')

/** Types at the end of the document in the window on screen. */
const write = async (words: string) => {
  await browser.execute(() => {
    const editor = document.querySelector<HTMLElement>('main [contenteditable=true]')!
    editor.focus()
    getSelection()!.selectAllChildren(editor.querySelector('p')!)
    getSelection()!.collapseToEnd()
  })
  await browser.pause(100)
  for (const key of words) {
    await browser.keys(key)
  }
}

describe('a second window of the built app', () => {
  const workspaceId = newId()
  const projectId = newId()
  const itemId = newId()
  const workspace = `Workspace ${workspaceId}`
  const project = `Checkout ${projectId}`
  const card = () => $(`//section[@aria-label='Workspaces']//button[contains(., '${workspace}')]`)

  before(async () => {
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: workspace })
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name: project, description: '' },
      colour: 'blue'
    })
    await call('create_item', {
      workspaceId,
      projectId,
      folderId: null,
      id: itemId,
      details: {
        title: 'Notes',
        content: { kind: 'document', text: 'First line', screens: 'headings' }
      }
    })
    // Another file can have hidden the contents.
    await browser.execute(() => localStorage.clear())
    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${project}')]`).click()
    await expect(heading()).toHaveText(project)
  })

  after(() => browser.switchToWindow('main'))

  it('should open with the project of the first one', async () => {
    await browser.keys(['Shift', 'F4'])
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2)
    await browser.switchToWindow('window-2')
    await expect(heading()).toHaveText(project)
    expect(await $$("nav[aria-label='Open projects'] [aria-label^='Close ']").length).toBe(1)
  })

  it('should show what is written in the other one, and the other way round', async () => {
    for (const label of ['main', 'window-2']) {
      await browser.switchToWindow(label)
      await $("//*[@role='row'][contains(., 'Notes')]").click()
      await expect(text()).toHaveText('First line')
    }
    await write(' from the second')
    await browser.switchToWindow('main')
    await expect(text()).toHaveText(expect.stringContaining('from the second'))

    await write(' and the first')
    await browser.switchToWindow('window-2')
    await expect(text()).toHaveText(expect.stringContaining('and the first'))
  })

  it('should be locked like the first one', async () => {
    await browser.switchToWindow('window-2')
    const address = await browser.getUrl()
    expect(address).toMatch(/^tauri:\/\/localhost\//)
    const ran = await browser.execute(() => {
      const script = document.createElement('script')
      script.textContent = 'window.ranInline = true'
      document.body.append(script)
      script.remove()
      location.href = 'http://127.0.0.1:9/'
      return 'ranInline' in window
    })
    expect(ran).toBe(false)
    await browser.pause(500)
    expect(await browser.getUrl()).toBe(address)
  })

  it('should not lead Home, because it is for its workspace alone', async () => {
    await browser.switchToWindow('window-2')
    await expect($("header button[aria-label^='Home']")).not.toExist()
    await browser.switchToWindow('main')
    await expect($("header button[aria-label^='Home']")).toBeDisplayed()
  })

  it('should tell the other one what runs in its terminals, and come to the front with it', async () => {
    await browser.switchToWindow('window-2')
    const terminal = () => $('section[aria-label=Terminal]')
    await $('button[aria-label=Terminal]').click()
    await terminal().$('.xterm-rows').waitForDisplayed()
    await browser.keys([...'cat', 'Enter'])
    const own = $('button=cat in Local')
    await own.waitForDisplayed()
    await $("button[aria-label='Hide terminal']").click()

    await browser.switchToWindow('main')
    const other = $("//footer//button[starts-with(normalize-space(), 'cat in ')][contains(., ' · Local')]")
    await other.waitForDisplayed()
    await expect($('button[aria-label=Terminal]')).toBeDisplayed()
    await picture('program-in-another-window')
    await other.click()

    await browser.switchToWindow('window-2')
    await terminal().waitForDisplayed()
    await browser.keys(['Control', 'd'])
    await own.waitForExist({ reverse: true })
    await $("button[aria-label='Close Local']").click()
    await terminal().waitForExist({ reverse: true })
    await browser.switchToWindow('main')
  })

  it('should be gone to from Home without a question', async () => {
    await browser.switchToWindow('main')
    await goHome()
    await picture('home-workspaces')
    await card().click()
    await browser.pause(500)
    await expect($('[role=dialog]')).not.toExist()
    expect(await browser.getWindowHandles()).toHaveLength(2)
  })

  it('should end alone', async () => {
    await browser.switchToWindow('window-2')
    await call('end_window', {}).catch(() => {})
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 1)
    await browser.switchToWindow('main')
    await expect($("input[aria-label='Write something down']")).toBeDisplayed()
  })

  it('should be asked for on Home, and have the page of the workspace', async () => {
    await card().click()
    await $('[role=dialog]').waitForDisplayed()
    await picture('open-workspace')
    await $('[role=dialog]').$("//button[contains(., 'In a new window')]").click()
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2)
    const [label] = (await browser.getWindowHandles()).filter((one) => one !== 'main')
    await browser.switchToWindow(label)
    await expect(heading()).toHaveText(workspace)
    await expect($("header button[aria-label^='Home']")).not.toExist()
    await picture('workspace-alone')
    await call('end_window', {}).catch(() => {})
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 1)
    await browser.switchToWindow('main')

    await enter(workspace)
    await picture('workspace-here')
    await $('main').$(`//*[@role='option'][contains(., '${project}')]`).click()
    await picture('project-here')
    await browser.keys(['Shift'])
    await browser.keys(['Shift'])
    await $('[role=dialog]').waitForDisplayed()
    await picture('search-workspaces')
    await browser.keys('Escape')
  })
})
