import '@xterm/xterm/css/xterm.css'

import { FitAddon } from '@xterm/addon-fit'
import { type ITheme, Terminal } from '@xterm/xterm'

import { onThemeChange } from '@components/appearance'

export interface ScreenProps {
  /** Called with what the person types or pastes, and with what a program asks a terminal to answer. */
  readonly onInput: (text: string) => void
  /** Called with how much text fits: when the screen is first drawn, and at each change. */
  readonly onSize: (columns: number, rows: number) => void
}

/**
 * The screen of a terminal. It lives longer than the view that shows it, so that its text stays while it is hidden.
 *
 * What a program writes is text, colours and moves of the cursor. It cannot reach the clipboard, name the window or open
 * a link: xterm.js does the first two only when it is asked to, and the third is refused here.
 * `vite.config.ts` changes what xterm.js would do against the content policy.
 */
export interface Screen {
  /** Draws the screen in an element of the page, until the function that it returns is called. */
  readonly mount: (host: HTMLElement) => () => void
  /** Takes the bytes that a program wrote, and answers once they are on the screen. */
  readonly write: (bytes: Uint8Array) => Promise<void>
  /** Gives it the focus, now or once it is drawn. */
  readonly focus: () => void
  readonly hasFocus: () => boolean
  readonly dispose: () => void
}

const FONT = 'ui-monospace, "SF Mono", Menlo, monospace'

export const createScreen = ({ onInput, onSize }: ScreenProps): Screen => {
  const element = document.createElement('div')
  element.style.height = '100%'
  const terminal = new Terminal({
    linkHandler: { activate: () => {} },
    fontFamily: FONT,
    fontSize: 13,
    lineHeight: 1.2,
    cursorBlink: true,
    scrollback: 5000,
    rightClickSelectsWord: false,
    theme: theme()
  })
  const fit = new FitAddon()
  terminal.loadAddon(fit)
  terminal.onData(onInput)
  // Before xterm.js, which would let a text that is pasted end its own paste and go on as if it was typed.
  element.addEventListener(
    'paste',
    (event) => {
      event.preventDefault()
      event.stopPropagation()
      terminal.paste(pasted(event.clipboardData?.getData('text/plain') ?? ''))
    },
    { capture: true }
  )

  const forgetTheme = onThemeChange(() => {
    terminal.options.theme = theme()
  })

  let isOpen = false
  let wantsFocus = false
  let told = ''
  const measure = () => {
    fit.fit()
    const { cols, rows } = terminal
    const size = `${cols} ${rows}`
    if (size === told) {
      return
    }
    told = size
    onSize(cols, rows)
  }

  return {
    mount: (host) => {
      host.append(element)
      if (!isOpen) {
        terminal.open(element)
      }
      isOpen = true
      measure()
      const sizes = new ResizeObserver(measure)
      sizes.observe(host)
      if (wantsFocus) {
        terminal.focus()
      }
      wantsFocus = false
      return () => {
        sizes.disconnect()
        element.remove()
      }
    },
    write: (bytes) => new Promise((resolve) => terminal.write(bytes, resolve)),
    focus: () => {
      if (element.isConnected) {
        terminal.focus()
      } else {
        wantsFocus = true
      }
    },
    hasFocus: () => element.contains(document.activeElement),
    dispose: () => {
      forgetTheme()
      terminal.dispose()
      element.remove()
    }
  }
}

/** The text without the signs that act on a terminal: only line ends and tabs stay. */
export const pasted = (text: string) => text.replace(/\p{Cc}/gu, (sign) => ('\t\n\r'.includes(sign) ? sign : ''))

/** The colours of the terminal, from the tokens. */
const theme = (): ITheme => {
  const tokens = getComputedStyle(document.documentElement)
  const colour = (name: string) => tokens.getPropertyValue(`--${name}`).trim() || undefined
  return {
    background: colour('bg-panel'),
    foreground: colour('text-default'),
    cursor: colour('text-default'),
    cursorAccent: colour('bg-panel'),
    selectionBackground: colour('bg-row-selected'),
    selectionInactiveBackground: colour('bg-row-hover'),
    scrollbarSliderBackground: colour('line-control'),
    scrollbarSliderHoverBackground: colour('line-field'),
    scrollbarSliderActiveBackground: colour('line-field'),
    black: colour('term-black'),
    red: colour('term-red'),
    green: colour('term-green'),
    yellow: colour('term-yellow'),
    blue: colour('term-blue'),
    magenta: colour('term-magenta'),
    cyan: colour('term-cyan'),
    white: colour('term-white'),
    brightBlack: colour('term-bright-black'),
    brightRed: colour('term-bright-red'),
    brightGreen: colour('term-bright-green'),
    brightYellow: colour('term-bright-yellow'),
    brightBlue: colour('term-bright-blue'),
    brightMagenta: colour('term-bright-magenta'),
    brightCyan: colour('term-bright-cyan'),
    brightWhite: colour('term-bright-white')
  }
}
