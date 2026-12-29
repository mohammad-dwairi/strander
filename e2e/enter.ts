import { $, browser } from '@wdio/globals'

/** Goes Home, from the icon at the left of the title bar, or stays there. */
export const goHome = async () => {
  const line = $("input[aria-label='Write something down']")
  await browser.waitUntil(async () => (await line.isExisting()) || (await way().isExisting()))
  if (!(await line.isExisting())) {
    await way().click()
  }
  await line.waitForDisplayed()
}

const way = () => $("header button[aria-label^='Home']")

/** Goes to a workspace by its name, from Home and in the same window. */
export const enter = async (workspace: string) => {
  await goHome()
  const card = $(`//section[@aria-label='Workspaces']//button[contains(., '${workspace}')]`)
  await card.waitForDisplayed()
  await card.scrollIntoView({ block: 'center' })
  await card.click()
  await $('[role=dialog]').$("//button[contains(., 'In this window')]").click()
  await $(`//main//h1[contains(., '${workspace}')]`).waitForDisplayed()
}
