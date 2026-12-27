import { $, $$, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { reload } from "./reload";

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>;
  };
}

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args,
  );

describe("projects that are open in the built app", () => {
  const workspaceId = newId();
  const workspace = `Workspace ${workspaceId}`;
  const names = ["First", "Second"].map((name) => `${name} ${newId()}`);
  const enter = () => $("main").$(`button*=${workspace}`).click();
  const tab = (name: string) =>
    $("nav[aria-label='Open projects']").$(`button*=${name}`);
  const title = () => $("main h1");

  before(async () => {
    await browser.switchToWindow("main");
    await call("create_workspace", { id: workspaceId, name: workspace });
    // With a second one there is a choice to make.
    await call("create_workspace", { id: newId(), name: "Another" });
    for (const name of names)
      await call("create_project", {
        workspaceId,
        id: newId(),
        details: { name, description: "" },
      });
    await reload();
    await enter();
  });

  it("should each have a tab, and have it again after a new start", async () => {
    for (const name of names) {
      await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
      await expect(title()).toHaveText(name);
      await $("header button[aria-label=Home]").click();
      await $(
        "main input[placeholder='Write something down']",
      ).waitForDisplayed();
      expect(await $$("nav").length).toBe(0);
    }

    await reload();
    await enter();

    // Home has no tabs, so the way to them is one of the projects.
    await $("main")
      .$(`//*[@role='option'][contains(., '${names[1]}')]`)
      .click();
    await tab(names[0]).click();
    await expect(title()).toHaveText(names[0]);
    await $(`button[aria-label='Close ${names[0]}']`).click();
    await expect(title()).toHaveText(names[1]);
    // The title bar alone names the one that is left.
    expect(await $$("nav [aria-label^='Close ']").length).toBe(0);
  });
});
