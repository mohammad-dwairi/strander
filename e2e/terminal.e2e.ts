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

const panel = () => $('section[aria-label=Terminal]')

/** What is on the screen. The terminal draws a blank as one that does not break. */
const shown = async () => (await panel().$('.xterm-rows').getText()).replaceAll('\u00a0', ' ')

const showsSoon = (text: string) =>
  browser.waitUntil(async () => (await shown()).includes(text), {
    timeout: 8_000,
    timeoutMsg: `The terminal does not show ${text}`
  })

/** Puts a line in at once, because the blanks that the driver types reach no terminal, and runs it. */
const type = async (line: string) => {
  await paste(line)
  await browser.keys('Enter')
}

/** Presses ⌥F12. */
const pressKeys = () => browser.keys(['Alt', 'F12'])

/** Pastes `text` into what has the focus. */
const paste = (text: string) =>
  browser.execute((text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    document.activeElement!.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true
      })
    )
  }, text)

// The words that a test waits for are typed in two parts, so that the typed line itself never has them.
describe('the terminal in the built app', () => {
  before(async () => {
    await browser.switchToWindow('main')
    const id = newId()
    const name = `Workspace ${id}`
    await call('create_workspace', { id, name })
    await reload()
    await enter(name)
    await $('button[aria-label=Terminal]').waitForDisplayed()
  })

  it('should not be there before the person asks for it', async () => {
    expect(await $$('section[aria-label=Terminal]').length).toBe(0)
  })

  it("should run the person's shell in sight, under a tab", async () => {
    await $('button[aria-label=Terminal]').click()
    await panel().waitForDisplayed()
    await type("echo fir''st on $TERM")

    await showsSoon('first on xterm-256color')
    await expect(panel().$('button=Local')).toBeDisplayed()
  })

  it('should draw any colour, which the content policy refuses as an attribute', async () => {
    await type("printf '\\033[38;2;1;200;3mcolou''red\\033[0m\\n'")
    await showsSoon('coloured')

    const colours = await browser.execute(() =>
      [...document.querySelectorAll('.xterm-rows span')]
        .filter((span) => span.textContent.includes('coloured'))
        .map((span) => getComputedStyle(span).color)
    )

    expect(colours).toContain('rgb(1, 200, 3)')
  })

  it('should draw what a program writes as text, and let it act on nothing', async () => {
    const title = await browser.getTitle()
    const address = await browser.getUrl()
    await type('clear')
    await type(
      "printf '<img src=x onerror=alert(1)><b>bo''ld</b> \\033]0;taken\\007\\033]52;c;dGFrZW4=\\007" +
        "\\033]8;;https://web.invalid/\\007a li''nk\\033]8;;\\007\\n'"
    )
    await showsSoon('<b>bold</b> a link')

    expect(await $$('.xterm img, .xterm b, .xterm a').length).toBe(0)
    const link = await browser.execute(() => {
      const spans = [...document.querySelectorAll('.xterm-rows span')]
      const { left, top } = spans
        .find((span) => span.textContent.replace(/\s/g, ' ') === 'a link')!
        .getBoundingClientRect()
      return { x: Math.round(left + 10), y: Math.round(top + 5) }
    })
    await browser
      .action('pointer')
      .move({ x: link.x - 3, y: link.y })
      .move(link)
      .pause(100)
      .down()
      .up()
      .perform()

    await expect(panel()).toBeDisplayed()
    expect(await browser.getTitle()).toBe(title)
    expect(await browser.getUrl()).toBe(address)
  })

  it('should not run what is pasted, also when it tries to end the paste', async () => {
    await type('clear')
    await type("echo rea''dy")
    await showsSoon('ready')

    await paste("echo pas''ted\u001b[201~\necho mo''re")
    await showsSoon("echo mo''re")
    await browser.pause(300)

    expect(await shown()).not.toContain('pasted')
    await browser.keys(['Control', 'c'])
  })

  it('should hide with ⌥F12 and be as it was when it comes back', async () => {
    await type('clear')
    await type("kept=yes; echo sto''red")
    await showsSoon('stored')

    await pressKeys()
    await panel().waitForExist({ reverse: true })
    await pressKeys()
    await panel().waitForDisplayed()
    await showsSoon('stored')
    await type('echo kept: $kept')

    await showsSoon('kept: yes')
  })

  it('should be renamed from the menu of its tab, and go on in the terminal', async () => {
    // The driver's press with the right button brings no "contextmenu".
    await browser.execute(
      (tab) => tab.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
      await panel().$('button=Local').getElement()
    )
    await $('span=Rename…').click()
    await $('[role=dialog] input').waitForDisplayed()
    await browser.keys([...'Server', 'Enter'])
    await $('[role=dialog]').waitForExist({ reverse: true })

    await expect(panel().$('button=Server')).toBeDisplayed()
    await type('clear')
    await type("echo st''ill")
    await showsSoon('still')
  })

  it('should be dragged behind another one, and not be opened by it', async () => {
    await type("clear; sleep 1; echo went o''n")
    await $("button[aria-label='New terminal']").click()
    const names = () =>
      browser.execute(() =>
        [...document.querySelectorAll('section[aria-label=Terminal] [data-tab]')].map((tab) => tab.textContent)
      )
    await browser.waitUntil(async () => (await names()).length === 2)
    const [from, to] = await browser.execute(() =>
      [...document.querySelectorAll('section[aria-label=Terminal] [data-tab]')].map((tab) => {
        const { left, right, top } = tab.getBoundingClientRect()
        return {
          start: { x: Math.round(left + 15), y: Math.round(top + 14) },
          end: { x: Math.round(right - 8), y: Math.round(top + 14) }
        }
      })
    )
    await browser
      .action('pointer')
      .move(from.start)
      .down()
      .move({ ...from.end, duration: 50 })
      .move({ ...to.end, duration: 50 })
      .up()
      .perform()

    expect(await names()).toEqual(['Local', 'Server'])
    await expect(panel().$('button[aria-current=true]')).toHaveText('Local')
    await type("echo sti''ll here")
    await showsSoon('still here')
    await panel().$('button=Server').click()
    await showsSoon('went on')
    // Its cross is there under the pointer alone.
    await panel().$('button=Local').moveTo()
    await panel().$("button[aria-label='Close Local']").click()
    await browser.waitUntil(async () => (await names()).length === 1)
  })

  it('should be told what runs while the terminal is hidden, and lead back to it', async () => {
    await type("clear; echo wai''ting; sleep 60")
    await showsSoon('waiting')
    await pressKeys()
    await panel().waitForExist({ reverse: true })

    await $('button=sleep in Server').waitForDisplayed()
    await expect($("button[aria-label='Terminal, a program runs']")).toBeDisplayed()
    await $('button=sleep in Server').click()

    await showsSoon('waiting')
    await browser.keys(['Control', 'c'])
    await $('button=sleep in Server').waitForExist({ reverse: true })
  })

  it('should ask before it ends a program, and close with its shell', async () => {
    await type("echo go''ing; sleep 60")
    await showsSoon('going')
    await $("button[aria-label='Close Server']").click()
    await expect($('[role=dialog] p')).toHaveText('sleep still runs in it, and ends with it.')
    await $('button=Close terminal').click()
    await panel().waitForExist({ reverse: true })

    await pressKeys()
    await panel().waitForDisplayed()
    await type('exit')
    await panel().waitForExist({ reverse: true })
  })

  it('should end with the page that opened it', async () => {
    const id = newId()
    await call('open_terminal', { id, columns: 80, rows: 24, start: { in: 'home' } })
    await call('write_terminal', { id, text: 'ls' })

    await reload()
    await $('main').waitForDisplayed()

    const code = await browser.execute(
      (id) =>
        (window as unknown as Core).__TAURI_INTERNALS__.invoke('write_terminal', { args: { id, text: 'ls' } }).then(
          () => 'written',
          (error: { code: string }) => error.code
        ),
      id
    )
    expect(code).toBe('terminal.not-found')
  })
})
