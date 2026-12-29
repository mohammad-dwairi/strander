import { mkdir, readFile, rm } from 'node:fs/promises'
import { $, browser, expect } from '@wdio/globals'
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

/** Where the build that is tested writes down what it would have opened. */
const BROWSER = '/tmp/strander-e2e-browser'

const COPIES = '/tmp/strander-e2e-files/saved'

const workspaceId = newId()

const id = newId()

const textOf = async () => {
  const item = (await call('read_item', { workspaceId, projectId: null, id })) as {
    details: { content: { text: string } }
  }
  return item.details.content.text
}

const opened = () => readFile(BROWSER, 'utf8').catch(() => '')

const part = (name: string) => $('main').$(`section[aria-label="${name}"]`)

const choose = (name: string) => $(`.//*[@role="menuitem"][contains(., "${name}")]`).click()

const saved = () => $('main').$('span=Saved').waitForDisplayed()

const written = [
  'Read [Raft](https://raft.example/) first.',
  '[The paper](https://raft.example/paper "In full")',
  '<!-- link: card -->\n[A page of ours](https://raft.example/private)',
  'The end.'
].join('\n\n')

/** Loads the page again, and opens the document. */
const openAnew = async () => {
  await reload()
  await enter(`Web ${workspaceId}`)
  await $(`.//*[@role="row"][contains(., "How Raft works")]`).click()
}

describe('a link of the web in the built app', () => {
  before(async () => {
    await rm(BROWSER, { force: true })
    await mkdir(COPIES, { recursive: true })
    await rm(`${COPIES}/How Raft works.html`, { force: true })
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: `Web ${workspaceId}` })
    await call('create_item', {
      ...{ workspaceId, projectId: null, id, folderId: null },
      details: { title: 'How Raft works', content: { kind: 'document', text: written, screens: 'headings' } }
    })
    await browser.execute(() => localStorage.clear())
    await openAnew()
    await part('A page of ours').waitForDisplayed()
  })

  it('should open nothing when a document is opened, and change nothing in it', async () => {
    await expect($('main').$('[data-web="https://raft.example/"]')).toHaveText('Raft')
    await expect($('main').$('p*=first.')).toHaveText(expect.stringContaining('(raft.example)'))
    await expect(part('A page of ours')).toHaveText(expect.stringContaining('raft.example'))
    expect(await opened()).toBe('')
    expect(await textOf()).toBe(written)
  })

  it('should open the page in the browser by a press, from a link and from a card', async () => {
    await $('main').$('[data-web="https://raft.example/"]').click()
    await browser.waitUntil(async () => (await opened()) === 'https://raft.example/')
    await part('A page of ours').$('button=A page of ours').click()
    await browser.waitUntil(async () => (await opened()) === 'https://raft.example/private')
  })

  it('should show a card, and a link again, as the person chooses', async () => {
    await $('main').$('p*=The paper').$("button[aria-label='Link options']").click()
    await expect($('.//*[@role="menuitem"][contains(., "Preview")]')).not.toExist()
    await choose('Compact card')
    await part('The paper').waitForDisplayed()
    await saved()
    expect(await textOf()).toBe(written.replace('[The paper]', '<!-- link: card -->\n[The paper]'))
    await picture('web-link-cards')

    const ours = part('A page of ours')
    await ours.$("button[aria-label='Link options']").click()
    await $(`.//*[@role="menuitem"][normalize-space(.)="Link"]`).click()
    await ours.waitForExist({ reverse: true })
    await browser.waitUntil(async () =>
      (await textOf()).endsWith('\n\n[A page of ours](https://raft.example/private)\n\nThe end.')
    )
  })

  it('should still have the card after a launch', async () => {
    await openAnew()
    await part('The paper').waitForDisplayed()
  })

  it('should have the card and the whole addresses in a copy for others', async () => {
    await $('button[aria-label=More]').click()
    await choose('Save a copy')
    const copy = $("[aria-label='The copy']")
    await expect(copy).toHaveText(expect.stringContaining('Raft (https://raft.example/)'))
    await picture('web-link-copy')
    await $('button=Save web page…').click()
    let page = ''
    await browser.waitUntil(async () => {
      page = await readFile(`${COPIES}/How Raft works.html`, 'utf8').catch(() => '')
      return page !== ''
    })
    expect(page).toContain('https://raft.example/paper')
    expect(page).not.toMatch(/<button|<a |src="http/)
  })
})
