import { $, $$, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";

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
    await browser.refresh();
    await enter();
  });

  it("should each have a tab, and have it again after a new start", async () => {
    await $("main").$("button=Projects").click();
    for (const name of names) {
      await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
      await expect(title()).toHaveText(name);
      // Home is where it was left, which is the page with all projects.
      await $("header button[aria-label=Home]").click();
      await expect(title()).toHaveText("Projects");
    }

    await browser.refresh();
    await enter();

    await tab(names[0]).click();
    await expect(title()).toHaveText(names[0]);
    await $(`button[aria-label='Close ${names[0]}']`).click();
    await expect(title()).toHaveText(names[1]);
    // The title bar alone names the one that is left.
    expect(await $$("nav [aria-label^='Close ']").length).toBe(0);
  });
});
