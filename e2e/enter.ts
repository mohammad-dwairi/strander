import { $ } from "@wdio/globals";

/** Goes to a workspace by its name, from the icon at the lower end of the strip at the right. */
export async function enter(workspace: string) {
  const open = $("button[aria-label^='Workspace: ']");
  await open.waitForDisplayed();
  await open.click();
  // The menu names the workspace on screen a second time, to rename it.
  await $(
    `//*[@role='menuitem'][contains(., '${workspace}')][not(contains(., 'Rename'))]`,
  ).click();
  await $(`button[aria-label='Workspace: ${workspace}']`).waitForDisplayed();
}
