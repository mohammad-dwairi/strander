import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { $, $$, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { FOLDER, startEmpty } from './codebase'
import { enter } from './enter'
import { reload } from './reload'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

const FILE = `${FOLDER}/src/shop/Checkout.java`

const STEPS = `${FOLDER}/src/Steps.java`

const KOTLIN = `${FOLDER}/src/main/kotlin/com/acme/shop/Price.kt`

const JAVA = `package shop;

/** Prices a basket. */
@Service
public final class Checkout {
    private static final int LIMIT = 400;

    public String price(String basket) {
        // <img src=x onerror=alert(1)>
        return "<b>" + basket + "</b>";
    }
}
`

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  )

const panel = () => $('section[aria-label=Code]')

const row = (name: string) => panel().$(`.//*[@role="row"][.//*[normalize-space(text())="${name}"]]`)

const editor = () => $('main .cm-content')

/** The colour that a word of the code is drawn in. */
const colourOf = (word: string) =>
  browser.execute((word) => {
    const span = [...document.querySelectorAll('.cm-line span')].find((span) => span.textContent === word)
    return span && getComputedStyle(span).color
  }, word)

/** Pastes `text` into what has the focus, with a page beside it as a browser puts it there. */
const paste = (text: string) =>
  browser.execute((text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    clipboardData.setData('text/html', '<b>never this</b>')
    document.activeElement!.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true
      })
    )
  }, text)

// The driver's own press with the right button brings no "contextmenu".
const pressRight = async (name: string, at?: { readonly x: number; readonly y: number }) =>
  browser.execute(
    (row, at) => {
      const { x, y } = row.getBoundingClientRect()
      row.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: at?.x ?? x + 60,
          clientY: at?.y ?? y + 12
        })
      )
    },
    (await row(name).getElement()) as unknown as HTMLElement,
    at
  )

const workspaceId = newId()

const projectId = newId()

const name = `Workspace ${workspaceId}`

describe('code in the built app', () => {
  before(async () => {
    startEmpty()
    mkdirSync(`${FOLDER}/src/shop`, { recursive: true })
    writeFileSync(FILE, JAVA)
    writeFileSync(`${FOLDER}/README.md`, '# Shop\n')
    mkdirSync(`${FOLDER}/src/main/kotlin/com/acme/shop`, { recursive: true })
    writeFileSync(KOTLIN, '// A price.\nfun price(): Int = round(400)\n')
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name })
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name: 'Checkout speed', description: '' },
      colour: 'blue'
    })
    const link = `strander://code/${basename(FOLDER)}/src/shop/Checkout.java`
    await call('create_item', {
      workspaceId,
      projectId,
      id: newId(),
      folderId: null,
      details: {
        title: 'How prices are made',
        content: { kind: 'document', text: `See [Checkout.java](${link}).`, screens: 'headings' }
      }
    })
    // No app was chosen here yet, also when these tests ran before.
    await browser.execute(() => localStorage.removeItem('last-app'))
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $('button[aria-label=Code]').waitForDisplayed()
  })

  it('should link the folder that the person chooses', async () => {
    // It is open already when it was at the last start.
    const button = $('button[aria-label=Code]')
    if ((await button.getAttribute('aria-pressed')) === 'false') {
      await button.click()
    }
    await panel().$('button*=Link a codebase').click()
    await $('[role=dialog]').$('button*=Choose folder').click()

    await expect(row('README.md')).toBeDisplayed()
    await expect(row('src')).toBeDisplayed()
    await expect(row('.git')).not.toBeExisting()
  })

  it('should open the menu of the right button beside the pointer, at its left where the window ends', async () => {
    const { width, height } = await browser.execute(() => ({ width: innerWidth, height: innerHeight }))
    const placeAt = async (at: { readonly x: number; readonly y: number }) => {
      await pressRight('README.md', at)
      await $('[role=menu]').waitForDisplayed()
      const place = await browser.execute(() => {
        const { left, right, top, bottom } = document.querySelector('[role=menu]')!.getBoundingClientRect()
        return { left, right, top, bottom }
      })
      await browser.keys('Escape')
      await $('[role=menu]').waitForExist({ reverse: true })
      return place
    }

    const inside = await placeAt({ x: 100, y: 100 })
    expect(Math.round(inside.left)).toBe(102)
    expect(Math.round(inside.top)).toBe(100)

    const atCorner = await placeAt({ x: width - 20, y: height - 20 })
    expect(Math.round(atCorner.right)).toBe(width - 22)
    expect(atCorner.bottom).toBeLessThanOrEqual(height)
  })

  it('should create a file and a folder from the menu of the right button', async () => {
    const create = async (what: string, name: string) => {
      await $(`.//*[@role="menuitem"][contains(., "New ${what}")]`).click()
      const dialog = $('[role=dialog]')
      await dialog.$('input').waitForDisplayed()
      await dialog.$('input').setValue(name)
      await dialog.$(`button=Create ${what}`).click()
      await dialog.waitForExist({ reverse: true })
    }
    await pressRight('src')
    await create('file', 'util/Rounding.java')

    await editor().waitForDisplayed()
    await expect(row('Rounding.java')).toBeDisplayed()
    expect(readFileSync(`${FOLDER}/src/util/Rounding.java`, 'utf8')).toBe('')
    await browser.waitUntil(() => browser.execute(() => document.activeElement!.classList.contains('cm-content')))

    await pressRight('README.md')
    await create('folder', 'empty')
    await expect(row('empty')).toBeDisplayed()
    // The next tests begin with every folder folded and no file open.
    await panel().$("button[aria-label='Collapse all']").click()
    await browser.execute(() => document.querySelector<HTMLElement>("button[aria-label^='Close Rounding']")!.click())
    await editor().waitForExist({ reverse: true })
  })

  it('should rename a file, and move those that are selected to the Trash', async () => {
    const trash = '/tmp/strander-e2e-trash'
    rmSync(trash, { recursive: true, force: true })
    for (const name of ['one.txt', 'two.txt', 'zoo.txt']) {
      writeFileSync(`${FOLDER}/${name}`, name)
    }
    await row('one.txt').click()
    await editor().waitForDisplayed()
    await pressRight('one.txt')
    await $(`.//*[@role="menuitem"][contains(., "Rename")]`).click()
    const dialog = $('[role=dialog]')
    await dialog.$('input').waitForDisplayed()
    await dialog.$('input').setValue('three.txt')
    await dialog.$('button=Rename file').click()
    await dialog.waitForExist({ reverse: true })
    await expect(row('three.txt')).toBeDisplayed()
    await expect(row('one.txt')).not.toBeExisting()
    await expect($("button[aria-label^='Close three.txt']")).toBeExisting()
    expect(readFileSync(`${FOLDER}/three.txt`, 'utf8')).toBe('one.txt')

    // The keys go on from the row, as it is called now.
    const focused = () => browser.execute(() => document.activeElement!.getAttribute('data-key'))
    await browser.waitUntil(async () => (await focused()) === 'three.txt')
    await browser.keys(['Shift', 'ArrowDown'])
    await browser.keys('Backspace')
    await expect(dialog.$('h2')).toHaveText('Move 2 items to the Trash?')
    await dialog.$('button=Move to Trash').click()
    await dialog.waitForExist({ reverse: true })
    await editor().waitForExist({ reverse: true })
    await expect(row('two.txt')).not.toBeExisting()
    expect(readdirSync(trash).sort()).toEqual(['three.txt', 'two.txt'])

    await browser.waitUntil(async () => (await focused()) === 'zoo.txt')
    await browser.keys('Delete')
    await dialog.$('button=Move to Trash').waitForDisplayed()
    // Return does what the question asks, without the mouse.
    await browser.waitUntil(() => browser.execute(() => document.activeElement!.textContent === 'Move to Trash'))
    await browser.keys('Enter')
    await dialog.waitForExist({ reverse: true })
    await expect(row('zoo.txt')).not.toBeExisting()
    expect(existsSync(`${FOLDER}/zoo.txt`)).toBe(false)
  })

  it('should open a file in the colours of its language, with its icon', async () => {
    await row('src').click()
    await row('shop').click()
    await row('Checkout.java').click()
    await editor().waitForDisplayed()

    await browser.waitUntil(async () => (await colourOf('class')) === 'rgb(169, 179, 255)')
    expect(await colourOf('400')).toBe('rgb(238, 180, 138)')
    const path = $("main [role=group][aria-label='Path of the file']")
    expect(await path.getText()).toContain(basename(FOLDER))
    expect(await path.getText()).toContain('Checkout.java')
    // The content policy would refuse the editor's own styles without the nonce.
    const gutter = await browser.execute(() => getComputedStyle(document.querySelector('.cm-gutters')!).display)
    expect(gutter).toBe('flex')
    const icons = await browser.execute(() =>
      [...document.querySelectorAll<HTMLImageElement>('section[aria-label=Code] [role=row] img')].map(
        ({ complete, naturalWidth }) => complete && naturalWidth > 0
      )
    )
    expect(icons.length).toBeGreaterThan(3)
    expect(icons).not.toContain(false)
  })

  it('should have the cursor for text over the code alone', async () => {
    const cursors = await browser.execute(() =>
      ['main .cm-scroller', 'main .cm-line', 'main .cm-gutters', 'header'].map(
        (part) => getComputedStyle(document.querySelector(part)!).cursor
      )
    )
    expect(cursors).toEqual(['text', 'text', 'default', 'default'])
  })

  it('should show what is selected in one line, by dragging and by a double click', async () => {
    const groundsOver = () =>
      browser.execute(() => {
        const box = document.querySelector('.cm-selectionBackground')?.getBoundingClientRect()
        if (!box) {
          return undefined
        }
        const grounds = document
          .elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          .filter((part) => part.closest('.cm-content'))
          .map((part) => getComputedStyle(part).backgroundColor)
        return { width: box.width, grounds: [...new Set(grounds)] }
      })
    /** What is selected is drawn a moment after it is. */
    const expectWidth = (least: number, most: number) =>
      browser.waitUntil(
        async () => {
          const width = (await groundsOver())?.width ?? 0
          return width > least && width < most
        },
        { timeoutMsg: `nothing between ${least} and ${most} px is selected` }
      )
    /** Presses the button on one word, moves to the end of another in its line, and lets go. */
    const drag = (from: string, to: string, clicks: number) =>
      browser.execute(
        (from, to, detail) => {
          const words = [...document.querySelectorAll('.cm-line span')]
          const boxOf = (word: string) => words.find((span) => span.textContent === word)!.getBoundingClientRect()
          const [start, end] = [boxOf(from), boxOf(to)]
          const send = (type: string, clientX: number, buttons: number) =>
            document.querySelector('.cm-content')!.dispatchEvent(
              new MouseEvent(type, {
                bubbles: true,
                cancelable: true,
                clientX,
                clientY: start.y + start.height / 2,
                buttons,
                detail
              })
            )
          send('mousedown', start.x + 1, 1)
          send('mousemove', end.right, 1)
          send('mouseup', end.right, 0)
        },
        from,
        to,
        clicks
      )

    await drag('private', 'static', 1)
    await expectWidth(60, 200)
    const dragged = await groundsOver()
    await drag('class', 'class', 2)
    await expectWidth(20, 60)
    const clicked = await groundsOver()

    expect(dragged?.grounds).toEqual(['rgba(0, 0, 0, 0)'])
    expect(clicked?.grounds).toEqual(['rgba(0, 0, 0, 0)'])
  })

  it('should open Kotlin in its colours, in a package that is one row', async () => {
    await row('main/kotlin').click()
    await row('com.acme.shop').click()
    await row('Price.kt').click()

    await browser.waitUntil(async () => (await colourOf('fun')) === 'rgb(169, 179, 255)')
    expect(await colourOf('round')).toBe(await colourOf('price'))
    expect(await colourOf('400')).toBe('rgb(238, 180, 138)')
    await row('Checkout.java').click()
    await browser.waitUntil(async () => (await editor().getText()).includes('class Checkout'))
  })

  it('should draw what stands in a file as text', async () => {
    expect(await editor().getText()).toContain('<img src=x onerror=alert(1)>')
    expect(await $$('main .cm-content img, main .cm-content b').length).toBe(0)
  })

  it('should save what is written, and take the plain text of the clipboard alone', async () => {
    await editor().click()
    await browser.keys(process.platform === 'darwin' ? ['Meta', 'ArrowUp'] : ['Control', 'Home'])
    await paste('// first\n')

    await browser.waitUntil(async () => readFileSync(FILE, 'utf8') === `// first\n${JAVA}`)
  })

  it('should have its own menu on the code, which cuts, copies and finds what is selected', async () => {
    writeFileSync(FILE, JAVA)
    await browser.waitUntil(async () => (await editor().getText()).startsWith('package shop'))
    /**
     * Presses a word with the right button. The driver's own press brings no "contextmenu". macOS selects the word
     * before that, which this does too.
     */
    const press = (word: string) =>
      browser.execute((word) => {
        const span = [...document.querySelectorAll('.cm-line span')].find((span) => span.textContent === word)!
        const { x, y, height } = span.getBoundingClientRect()
        getSelection()!.selectAllChildren(span)
        return !span.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            button: 2,
            clientX: x + 2,
            clientY: y + height / 2
          })
        )
      }, word)
    const menu = $('[role=menu][aria-label=Code]')
    const item = (name: string) => menu.$(`.//*[@role="menuitem"][.//*[text()="${name}"]]`)
    const isDisabled = async (name: string) => (await item(name).getAttribute('aria-disabled')) === 'true'
    const selected = () => browser.execute(() => String(getSelection()))

    // The press put the cursor there, and nothing is selected.
    expect(await press('class')).toBe(true)
    await menu.waitForDisplayed()
    expect(await isDisabled('Cut')).toBe(true)
    expect(await isDisabled('Copy')).toBe(true)
    await browser.keys('Escape')
    await menu.waitForExist({ reverse: true })
    expect(await selected()).toBe('')

    await browser.execute(() => {
      document.addEventListener('copy', (event) => {
        document.body.dataset.copied = event.clipboardData!.getData('text/plain')
      })
      const line = [...document.querySelectorAll('.cm-line')].find((line) =>
        line.textContent.includes('class Checkout')
      )!
      getSelection()!.selectAllChildren(line)
    })
    await expect($('.cm-selecting')).toExist()
    await press('class')
    await item('Copy').click()
    await menu.waitForExist({ reverse: true })
    const LINE = 'public final class Checkout {'
    expect(await browser.execute(() => document.body.dataset.copied)).toBe(LINE)
    expect(await selected()).toBe(LINE)

    await press('class')
    await item('Cut').click()
    await browser.waitUntil(async () => readFileSync(FILE, 'utf8') === JAVA.replace(LINE, ''))
    await browser.keys([process.platform === 'darwin' ? 'Meta' : 'Control', 'z'])
    await browser.waitUntil(async () => readFileSync(FILE, 'utf8') === JAVA)

    await press('class')
    await item('Find in file').click()
    await expect($('.cm-find [name=search]')).toBeFocused()
    await browser.keys('Escape')
  })

  it('should open the file in an app that the person chooses, and offer it first the next time', async () => {
    const menu = () => $('main').$('button[aria-label=More]').click()
    const choice = (name: string) => $(`.//*[@role="menuitem"][contains(., "${name}")]`)

    await menu()
    await choice('Open with').click()
    await choice('Example Editor').click()
    await $('[role=menu]').waitForExist({ reverse: true })
    await menu()
    await choice('Open in Example Editor').click()

    await $('[role=menu]').waitForExist({ reverse: true })
    await expect($('[role=alert]')).not.toBeExisting()
  })

  it('should follow the disk while nobody writes in it', async () => {
    const added = `New${Date.now()}.java`
    writeFileSync(FILE, `// outside\n${JAVA}`)
    writeFileSync(`${FOLDER}/src/${added}`, '')

    await browser.waitUntil(async () => (await editor().getText()).startsWith('// outside'))
    await row(added).waitForDisplayed()
  })

  it('should open a terminal in the folder of the codebase', async () => {
    await browser.keys(['Alt', 'F12'])
    const terminal = $('section[aria-label=Terminal]')
    await terminal.waitForDisplayed()
    await expect(terminal.$('button=strander-e2e-codebase')).toBeDisplayed()
    await paste('echo "in=$(pwd)="')
    await browser.keys('Enter')

    await browser.waitUntil(async () => (await terminal.$('.xterm-rows').getText()).includes('strander-e2e-codebase='))
    await browser.keys(['Alt', 'F12'])
  })

  it('should find a text far down in a file, show it there, and open the file at it', async () => {
    const lines = Array.from({ length: 400 }, (_, at) => `// line ${at + 1}`)
    lines[249] = '    int basket = 0; // the wanted basket'
    writeFileSync(`${FOLDER}/src/shop/Long.java`, lines.join('\n'))
    const search = $('[role=dialog]')
    /** The line that is selected in the editor, and whether it is in the middle of what is in sight. */
    const shown = (within: string) =>
      browser.execute((within) => {
        const box = document.querySelector(`${within} .cm-scroller`)
        const line = [...document.querySelectorAll(`${within} .cm-line`)].find((line) =>
          line.textContent?.includes('wanted basket')
        )
        if (!box || !line) {
          return undefined
        }
        const [outer, inner] = [box, line].map((part) => part.getBoundingClientRect())
        const from = (inner.y - outer.y) / outer.height
        return from > 0.2 && from < 0.8
      }, within)

    await browser.keys([process.platform === 'darwin' ? 'Meta' : 'Control', 'Shift', 'f'])
    await search.$('input').waitForDisplayed()
    await browser.keys([...'wanted basket'])
    await search.$('[role=option]').waitForDisplayed()
    await browser.waitUntil(() => shown('[aria-label=Preview]'))
    await browser.keys('Enter')

    await search.waitForExist({ reverse: true })
    await browser.waitUntil(() => shown('main'))
    // The person goes on in the file, at what was found.
    const chosen = await browser.execute(() => ({
      isInCode: document.activeElement?.closest('main .cm-content') !== null,
      width: document.querySelector('main .cm-selectionBackground')?.getBoundingClientRect().width
    }))
    expect(chosen.isInCode).toBe(true)
    expect(chosen.width).toBeGreaterThan(60)
  })

  it('should open a file by the starts of the words in its name', async () => {
    await browser.keys([process.platform === 'darwin' ? 'Meta' : 'Control', 'Shift', 'o'])
    await $('[role=dialog] input').waitForDisplayed()
    await browser.keys([...'chj'])
    await expect($('[role=dialog] [role=option]')).toHaveText(expect.stringContaining('Checkout.java'))
    await browser.keys('Enter')

    await browser.waitUntil(async () => (await editor().getText()).includes('class Checkout'))
  })

  it('should open a file from a link in a document, and say there when it is gone', async () => {
    const text = $('main [aria-label=Text]')
    const link = text.$('[data-file]')
    await $('button[aria-label=Contents]').click()
    const item = `.//*[@role="row"][contains(., "How prices are made")]`
    await $(item).click()
    await link.waitForDisplayed()

    await link.click()
    await browser.waitUntil(async () => (await editor().getText()).includes('class Checkout'))

    renameSync(FILE, `${FILE}.old`)
    await $(item).click()
    await expect(text).toHaveText(expect.stringContaining('Checkout.java (the file is gone)'))
    await expect(link).not.toBeExisting()
    renameSync(`${FILE}.old`, FILE)
  })

  it('should link a file that the person chooses', async () => {
    await $('main [aria-label=Text] p').click()
    await browser.keys(['End'])
    await browser.keys([...' /link'])
    await browser.keys('Enter')
    await $('[role=dialog] input').waitForDisplayed()
    await browser.keys([...'pri'])
    await $('[role=dialog] [role=menuitem]').waitForDisplayed()
    await browser.keys('Enter')
    await $('[role=dialog]').waitForExist({ reverse: true })
    await expect($("main [data-file*='Price.kt']")).toHaveText('Price.kt')

    // The person goes on in the text, and what they type is no part of the link.
    await browser.keys([...' too'])
    await expect($('main [aria-label=Text] p')).toHaveText(expect.stringMatching(/\. Price\.kt too$/))
  })

  it('should follow the lines that a step of a walkthrough shows, and say when they changed', async () => {
    const git = (...args: string[]) => execFileSync('git', ['-C', FOLDER, ...args], { encoding: 'utf8' }).trim()
    const commit = () => {
      git('add', 'src/Steps.java')
      git('commit', '-m', 'Steps', '--', 'src/Steps.java')
      return git('rev-parse', 'HEAD')
    }
    for (const [name, value] of [
      ['user.name', 'Someone'],
      ['user.email', 'someone@example.com'],
      ['commit.gpgsign', 'false']
    ]) {
      git('config', name, value)
    }
    writeFileSync(STEPS, 'one\ntwo\nthree\nfour\n')
    const address = `strander://code/${basename(FOLDER)}/src/Steps.java`
    const textAt = (hash: string, lines: string) =>
      `<!-- walkthrough -->\n1. **It counts**\n\n   [Steps.java](${address}?at=${hash}#${lines})`
    const walkthrough = { workspaceId, projectId, id: newId() }
    await call('create_item', {
      ...walkthrough,
      folderId: null,
      details: {
        title: 'How it counts',
        content: { kind: 'document', text: textAt(commit(), 'L2-L3'), screens: 'headings' }
      }
    })
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    const contents = $('button[aria-label=Contents]')
    await contents.waitForDisplayed()
    if ((await contents.getAttribute('aria-pressed')) === 'false') {
      await contents.click()
    }
    await $(`.//*[@role="row"][contains(., "How it counts")]`).click()

    const step = $('main ol[data-steps] > li')
    const shows = (wanted: string[]) =>
      browser.waitUntil(async () => {
        const lines = await browser.execute(() =>
          [...document.querySelectorAll('main [data-steps] .cm-line')].map((line) => line.textContent)
        )
        return JSON.stringify(lines) === JSON.stringify(wanted)
      })
    await expect(step.$('[data-title]')).toHaveText('It counts')
    await shows(['two', 'three'])

    writeFileSync(STEPS, 'new\none\ntwo\n3\nfour\n')
    // A document reads the files that it shows every five seconds.
    const again = { timeout: 15_000 }
    await step.$('span=Changed since this was written').waitForDisplayed(again)
    await shows(['two', '3'])
    await step.$('button=Show changes').click()
    await shows(['two', 'three', '3'])
    const hash = commit()
    await step.$('button=The text is still right').waitForDisplayed(again)
    await step.$('button=The text is still right').click()
    await shows(['two', '3'])
    await browser.waitUntil(async () => {
      const { details } = (await call('read_item', walkthrough)) as {
        details: { content: { text: string } }
      }
      return details.content.text === textAt(hash, 'L3-L4')
    })
  })

  it('should let the page name no folder and no file outside the codebase', async () => {
    const codes = await browser.execute(async () => {
      const { invoke } = (window as unknown as Core).__TAURI_INTERNALS__
      const codeOf = (command: string, args: object) =>
        invoke(command, { args }).then(
          () => 'done',
          (error: { code: string }) => error.code
        )
      const id = '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0'
      const codebase = { workspaceId: id, projectId: id, id }
      const read = (path: string) => codeOf('read_code_file', { codebase, path, known: null })
      return [
        await codeOf('link_codebase', { ...codebase, folder: '/etc' }),
        await read('/etc/passwd'),
        await read('../secret'),
        await read('.git/config')
      ]
    })

    expect(codes).toEqual(Array(4).fill('arguments.invalid'))
  })
})
