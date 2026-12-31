import { $ } from '@wdio/globals'

/** Shows the panel of a switch at a side of the window. An earlier test, or an earlier run, can have left it open. */
export const showPanel = async (name: string) => {
  const button = $(`button[aria-label^='${name}'][aria-pressed]`)
  await button.waitForDisplayed()
  if ((await button.getAttribute('aria-pressed')) === 'false') {
    await button.click()
  }
}
