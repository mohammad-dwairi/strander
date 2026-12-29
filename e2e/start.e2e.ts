import { $, $$, browser, expect } from '@wdio/globals'

import { reload } from './reload'

describe('the built app', () => {
  before(async () => {
    await browser.switchToWindow('main')
    // The other tests can have left another page.
    await reload()
  })

  it('should be at Home at every start, with nothing to choose', async () => {
    await browser.execute(() => localStorage.removeItem('last-workspace'))
    await reload()
    await expect($("input[aria-label='Write something down']")).toBeDisplayed()
    await expect($("section[aria-label='Workspaces']")).toBeDisplayed()
    expect(await $$('[role=alert]').length).toBe(0)
  })
})
