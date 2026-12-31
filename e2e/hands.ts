import { browser } from '@wdio/globals'
import type { ChainablePromiseElement } from 'webdriverio'

/** Presses one key after the other, as a person who types. */
export const press = async (keys: Iterable<string>) => {
  for (const key of keys) {
    await browser.keys(key)
  }
}

/** Pastes `text` into what has the focus, with a page beside it as a browser puts it there. */
export const paste = (text: string) =>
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

/** Opens the menu of an element, at a point of the window or else within it. The driver's own press with the right button brings no "contextmenu". */
export const openMenuOf = async (element: ChainablePromiseElement, at?: { readonly x: number; readonly y: number }) =>
  browser.execute(
    (element, at) => {
      const { x, y } = element.getBoundingClientRect()
      element.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: at?.x ?? x + 20,
          clientY: at?.y ?? y + 5
        })
      )
    },
    (await element.getElement()) as unknown as HTMLElement,
    at
  )
