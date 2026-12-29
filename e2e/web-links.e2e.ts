import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'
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

/** Where the build that is tested has the picture of every page, and writes down what it would have asked and opened. */
const WEB = '/tmp/strander-e2e-web'

const BROWSER = '/tmp/strander-e2e-browser'

const COPIES = '/tmp/strander-e2e-files/saved'

const workspaceId = newId()

const id = newId()

const table = Array.from({ length: 256 }, (_, sign) =>
  Array.from({ length: 8 }).reduce<number>((sum) => (sum & 1 ? 0xedb88320 ^ (sum >>> 1) : sum >>> 1), sign)
)

/** A picture of one colour, as PNG. */
const png = (width: number, height: number, colour: readonly number[]) => {
  const number = (value: number) => {
    const bytes = Buffer.alloc(4)
    bytes.writeUInt32BE(value >>> 0)
    return bytes
  }
  const part = (name: string, content: Buffer) => {
    const body = Buffer.concat([Buffer.from(name), content])
    const sum = body.reduce((sum, byte) => table[(sum ^ byte) & 0xff] ^ (sum >>> 8), 0xffffffff)
    return Buffer.concat([number(content.length), body, number(~sum)])
  }
  const row = Buffer.from([0, ...Array.from({ length: width }, () => colour).flat()])
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    part('IHDR', Buffer.concat([number(width), number(height), Buffer.from([8, 2, 0, 0, 0])])),
    part('IDAT', deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))),
    part('IEND', Buffer.alloc(0))
  ])
}

const textOf = async () => {
  const item = (await call('read_item', { workspaceId, projectId: null, id })) as {
    details: { content: { text: string } }
  }
  return item.details.content.text
}

/** What the sites were asked for so far. */
const asked = () => readFile(`${WEB}/asked`, 'utf8').catch(() => '')

const opened = () => readFile(BROWSER, 'utf8').catch(() => '')

const part = (name: string) => $('main').$(`section[aria-label="${name}"]`)

const choose = (name: string) => $(`.//*[@role="menuitem"][contains(., "${name}")]`).click()

const saved = () => $('main').$('span=Saved').waitForDisplayed()

const written = [
  'Read [Raft](https://raft.example/) first.',
  '[The paper](https://raft.example/paper "In full")',
  '<!-- link: preview -->\n[A page of ours](https://raft.example/private)',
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
    await rm(WEB, { recursive: true, force: true })
    await mkdir(WEB, { recursive: true })
    await mkdir(COPIES, { recursive: true })
    await rm(`${COPIES}/How Raft works.html`, { force: true })
    await writeFile(`${WEB}/picture.png`, png(480, 252, [47, 98, 208]))
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: `Web ${workspaceId}` })
    await call('create_item', {
      ...{ workspaceId, projectId: null, id, folderId: null },
      details: { title: 'How Raft works', content: { kind: 'document', text: written } }
    })
    await browser.execute(() => localStorage.clear())
    await openAnew()
    await part('A page of ours').waitForDisplayed()
  })

  it('should ask no site and open nothing when a document is opened', async () => {
    await expect($('main').$('[data-web="https://raft.example/"]')).toHaveText('Raft')
    await expect($('main').$('p*=first.')).toHaveText(expect.stringContaining('(raft.example)'))
    await expect(part('A page of ours')).toHaveText(expect.stringContaining('Get a preview from raft.example?'))
    expect(await asked()).toBe('')
    expect(await opened()).toBe('')
    expect(await textOf()).toBe(written)
    await picture('web-link-asks')
  })

  it('should open the page in the browser by a press', async () => {
    await $('main').$('[data-web="https://raft.example/"]').click()
    await browser.waitUntil(async () => (await opened()) === 'https://raft.example/')
    expect(await asked()).toBe('')
  })

  it('should show a card, and a preview once the person asks the site for it', async () => {
    await $('main').$('p*=The paper').$("button[aria-label='Link options']").click()
    await choose('Compact card')
    const paper = part('The paper')
    await paper.waitForDisplayed()
    await saved()
    expect(await textOf()).toBe(written.replace('[The paper]', '<!-- link: card -->\n[The paper]'))
    expect(await asked()).toBe('')

    await paper.$("button[aria-label='Link options']").click()
    await choose('Preview')
    await paper.$('button=Get preview').waitForDisplayed()
    expect(await asked()).toBe('')
    await paper.$('button=Get preview').click()
    // What a site says is text.
    await paper.$('canvas').waitForDisplayed()
    await expect(paper).toHaveText(expect.stringContaining('Raft, <b>explained</b>'))
    expect(await asked()).toBe('https://raft.example/paper\n')
    const colour = await browser.execute(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('main section canvas')!
      return [canvas.width, canvas.height, ...canvas.getContext('2d')!.getImageData(9, 9, 1, 1).data]
    })
    expect(colour).toEqual([480, 252, 47, 98, 208, 255])
    await saved()
    expect(await textOf()).toBe(written.replace('[The paper]', '<!-- link: preview -->\n[The paper]'))
    await picture('web-link-preview')
  })

  it('should say why a site shows none, and keep the link', async () => {
    const ours = part('A page of ours')
    await ours.$('button=Get preview').click()
    await ours.$('[role=alert]').waitForDisplayed()
    await expect(ours.$('[role=alert]')).toHaveText(expect.stringContaining('needs you to sign in'))
    await picture('web-link-problem')
    await ours.$('button=Keep the link').click()
    await ours.waitForExist({ reverse: true })
    await saved()
    expect(await textOf()).toContain('\n\n[A page of ours](https://raft.example/private)\n\nThe end.')
  })

  it('should still have the preview after a launch, without asking the site again', async () => {
    const before = await asked()
    await openAnew()
    await part('The paper').$('canvas').waitForDisplayed()
    expect(await asked()).toBe(before)
  })

  it('should have the preview and the whole addresses in a copy for others', async () => {
    await $('button[aria-label=More]').click()
    await choose('Save a copy')
    const copy = $("[aria-label='The copy']")
    await copy.$('canvas').waitForDisplayed()
    await expect(copy).toHaveText(expect.stringContaining('Raft (https://raft.example/)'))
    await picture('web-link-copy')
    await $('button=Save web page…').click()
    let page = ''
    await browser.waitUntil(async () => {
      page = await readFile(`${COPIES}/How Raft works.html`, 'utf8').catch(() => '')
      return page !== ''
    })
    expect(page).toContain('One leader takes every change')
    expect(page).toContain('https://raft.example/paper')
    expect(page).toMatch(/<img [^>]*src="data:image\/jpeg;base64,/)
    expect(page).not.toMatch(/<canvas|<button|<a |src="http/)
  })
})
