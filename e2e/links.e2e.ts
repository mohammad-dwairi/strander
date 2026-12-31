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

const workspaceId = newId()

const projectId = newId()

const boardId = newId()

const flowId = newId()

const id = newId()

const other = newId()

const part = (name: string) => $('main').$(`section[aria-label="${name}"]`)

/** How much further the text of the document is from the left of its place than from the right. */
const asideOf = () =>
  browser.execute(() => {
    const page = document.querySelector('main article')!
    const place = page.parentElement!.getBoundingClientRect()
    const { left, right } = page.getBoundingClientRect()
    const { paddingLeft, paddingRight } = getComputedStyle(page)
    return left + parseFloat(paddingLeft) - place.left - (place.right - right + parseFloat(paddingRight))
  })

const textOf = async (id: string) => {
  const item = (await call('read_item', { workspaceId, projectId, id })) as {
    details: { content: { text: string } }
  }
  return item.details.content.text
}

describe('what a document leads to in the built app', () => {
  before(async () => {
    await browser.switchToWindow('main')
    const name = `Links ${workspaceId}`
    await call('create_workspace', { id: workspaceId, name })
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name: 'Checkout speed', description: '' },
      colour: 'blue'
    })
    const tracker = { workspaceId, projectId, id: boardId }
    const board = (await call('create_tracker', {
      tracker,
      key: 'PAY',
      details: { name: 'Payments', usesSprints: false }
    })) as { columns: { id: string }[] }
    const done = { name: 'column', value: board.columns.at(-1)!.id }
    for (const [title, properties] of [
      ['Take cards', [done]],
      ['Price the basket in one request', []],
      ['Send receipts', []]
    ] as const) {
      await call('create_ticket', {
        tracker,
        id: newId(),
        start: { kind: 'story', title, partOf: null },
        properties,
        spot: { beforeId: null }
      })
    }
    const make = (id: string, title: string, content: object) =>
      call('create_item', {
        workspaceId,
        projectId,
        id,
        folderId: null,
        details: { title, content }
      })
    const card = (text: string, x: number) => ({
      id: newId(),
      type: 'text',
      x,
      y: 0,
      width: 200,
      height: 80,
      text
    })
    await make(flowId, 'The flow', {
      kind: 'canvas',
      nodes: [card('Basket', 0), card('Paid', 320)],
      edges: [],
      background: 'dots'
    })
    await make(other, 'Load test', {
      kind: 'document',
      screens: 'headings',
      text: `It held for an hour.\n\n[How it works](strander://item/${id})`
    })
    await make(id, 'How it works', {
      kind: 'document',
      screens: 'headings',
      text: [
        `Read [the test](strander://item/${other}) first.`,
        `[Payments](strander://tracker/${boardId})`,
        `[The flow](strander://item/${flowId})`,
        `[Load test](strander://item/${other})`,
        `[Old plan](strander://item/${newId()})`,
        'The end.'
      ].join('\n\n')
    })
    // What another file left open is not to be there.
    await browser.execute(() => localStorage.clear())
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $(`.//*[@role="row"][contains(., "How it works")]`).click()
    await part('Payments').waitForDisplayed()
  })

  it('should show a tracker, a canvas and a document where a link stands alone', async () => {
    await part('Payments').$('li*=Price the basket in one request').waitForDisplayed()
    await expect(part('Payments').$$('li')).toBeElementsArrayOfSize(2)
    await part('The flow').$('p*=Basket').waitForDisplayed()
    await part('Load test').$('p=It held for an hour.').waitForDisplayed()
    await expect(part('Old plan')).toHaveText(expect.stringContaining('not in the workspace any more'))
    // The two documents lead to each other, and neither is drawn without end.
    await expect($$('main section section')).toBeElementsArrayOfSize(0)
    await expect($('main').$('[data-record]')).toHaveText('the test')
  })

  it('should find what to link to, and show it as a card or a link', async () => {
    await browser.execute(() => {
      const editor = document.querySelector<HTMLElement>('main [contenteditable=true]')!
      editor.focus()
      getSelection()!.collapse(editor.lastElementChild!.firstChild, 8)
    })
    await browser.pause(100)
    await browser.keys('Enter')
    for (const key of '/link') {
      await browser.keys(key)
    }
    await browser.keys('Enter')
    await $('[role=dialog]').waitForDisplayed()
    for (const key of 'checkout') {
      await browser.keys(key)
    }
    await $(`.//*[@role="menuitem"][contains(., "Checkout speed")]`).waitForDisplayed()
    await browser.keys('Enter')

    const card = part('Checkout speed')
    await card.waitForDisplayed()
    const choose = (name: string) => $(`.//*[@role="menuitem"][contains(., "${name}")]`).click()
    // Anywhere on the box but its name.
    await card.click({ x: 60 })
    await choose('Compact card')
    await $('main').$('span=Saved').waitForDisplayed()
    expect(await textOf(id)).toContain(`[Checkout speed](strander://project/${projectId}?as=card)`)
    await card.$("button[aria-label='Link options']").click()
    await choose('Link')
    await card.waitForExist({ reverse: true })
    await $('main').$('span=Saved').waitForDisplayed()
    expect(await textOf(id)).toContain(`The end.\n\n[Checkout speed](strander://project/${projectId}?as=link)`)
  })

  it('should copy a link of a sentence as it is written', async () => {
    // It stays in the page, because the clipboard is that of whoever sits at this Mac.
    await browser.execute(() => {
      document.execCommand = () => {
        const clipboardData = new DataTransfer()
        document.dispatchEvent(new ClipboardEvent('copy', { clipboardData, cancelable: true }))
        document.body.dataset.copied = clipboardData.getData('text/plain')
        return true
      }
    })
    await $('main').$('p*=the test').$("button[aria-label='Link options']").click()
    await $(`.//*[@role="menuitem"][contains(., "Copy link")]`).click()

    await browser.waitUntil(
      async () => (await browser.execute(() => document.body.dataset.copied)) === `[the test](strander://item/${other})`
    )
    await browser.execute(() => {
      delete (document as Partial<Document>).execCommand
    })
  })

  it('should lead a strand of the cable to each card once the person wants one', async () => {
    const choose = async (name: string) => {
      await $("button[aria-label='Settings']").click()
      await $(`.//*[@role="menuitem"][contains(., "Document defaults")]`).click()
      await $(`.//*[@role="menuitem"][contains(., "${name}")]`).click()
    }
    await choose('Paper texture')
    await choose('Cable to what it shows')
    await $('svg[data-cable]').waitForExist()

    // Each strand ends beside the first line of its card, also while the cards are still reading.
    await browser.waitUntil(() =>
      browser.execute(() => {
        const cable = document.querySelector('svg[data-cable]')!
        const { top } = cable.getBoundingClientRect()
        const ends = [...cable.querySelectorAll('path[data-strand]')]
          .map((path) => / 76 (\S+)$/.exec(path.getAttribute('d')!)?.[1])
          .flatMap((y) => (y === undefined ? [] : [Number(y)]))
          .sort((one, other) => one - other)
        const cards = [...document.querySelectorAll('main [data-knot]')]
        return (
          cards.length > 2 &&
          ends.length === cards.length &&
          cards.every((card, at) => {
            const line = card.firstElementChild!.getBoundingClientRect()
            return Math.abs(line.top + line.height / 2 - top - ends[at]) < 1.5
          })
        )
      })
    )
    expect(
      await browser.execute(
        () => getComputedStyle(document.querySelector('main article')!.parentElement!).backgroundImage
      )
    ).toContain('smooth-paper')
    await picture('document-with-cable')
    // The room for the cable does not push the text aside.
    expect(Math.abs(await asideOf())).toBeLessThan(1)
    // The document can be without it, whatever the others have.
    const chooseHere = async (name: string) => {
      await $("main button[aria-label='More']").click()
      await $(`.//*[@role="menuitem"][contains(., "Look")]`).click()
      const cable = `//*[@role="group"][contains(., "Cable")]`
      await $(`${cable}//*[@role="menuitem"][contains(., "${name}")]`).click()
    }
    await chooseHere('Off')
    await expect($('svg[data-cable]')).not.toExist()
    await chooseHere('Default (on)')
    await expect($('svg[data-cable]')).toExist()
    await choose('Paper texture')
    await choose('Cable to what it shows')
    await expect($('svg[data-cable]')).not.toExist()
  })

  it('should be as wide as the person wants it, and never wider than its place', async () => {
    const choose = async (name: string) => {
      await $("main button[aria-label='More']").click()
      await $(`.//*[@role="menuitem"][contains(., "Look")]`).click()
      const width = `//*[@role="group"][contains(., "Width")]`
      await $(`${width}//*[@role="menuitem"][.="${name}"]`).click()
    }
    /** How wide the text is, how wide its place is, and whether something stands out of that. */
    const measured = () =>
      browser.execute(() => {
        const page = document.querySelector('main article')!
        const place = page.parentElement!
        const { paddingLeft, paddingRight } = getComputedStyle(page)
        return {
          text: page.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
          room: place.clientWidth - 80,
          isOver: place.scrollWidth > place.clientWidth
        }
      })
    for (const [name, most] of [
      ['Wide', 960],
      ['Full width', Infinity],
      ['Normal', 680]
    ] as const) {
      await choose(name)
      await browser.waitUntil(async () => {
        const { text, room } = await measured()
        return Math.abs(text - Math.min(room, most)) < 1
      })
      expect((await measured()).isOver).toBe(false)
      expect(Math.abs(await asideOf())).toBeLessThan(1)
      await picture(`document-${name.toLowerCase().replace(' ', '-')}`)
    }
    await choose('Default (normal)')
  })

  it('should open what a card shows', async () => {
    await part('Payments').$('button=Payments').click()

    await $("button[aria-label='Close Payments']").waitForDisplayed()
  })
})
