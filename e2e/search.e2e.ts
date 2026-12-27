import { $, browser, expect } from "@wdio/globals";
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

const SHIFT = "\uE008";

describe("the search over everything in the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const workspace = `Workspace ${workspaceId}`;
  const name = `Project ${projectId}`;

  before(async () => {
    await browser.switchToWindow("main");
    await call("create_workspace", { id: workspaceId, name: workspace });
    // With a second one there is a choice to make.
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name, description: "" },
    });
    await call("create_item", {
      workspaceId,
      projectId,
      id: newId(),
      folderId: null,
      details: {
        title: "How writes are taken",
        content: {
          kind: "document",
          text: "One leader takes every <b>write</b>.",
        },
      },
    });
    await reload();
    await $("main").$(`button*=${workspace}`).click();
    await $("main")
      .$(`//*[@role='option'][contains(., '${name}')]`)
      .waitForDisplayed();
  });

  after(() =>
    call("delete_project", { workspaceId, id: projectId, revision: 1 }),
  );

  it("should open with two presses of the shift key, and lead from Home to a document of a project", async () => {
    await browser
      .action("key")
      .down(SHIFT)
      .up(SHIFT)
      .pause(60)
      .down(SHIFT)
      .up(SHIFT)
      .perform();
    const search = $("[role=dialog]");
    await search.$("input").waitForDisplayed();
    await browser.keys([..."every leader"]);

    const row = search.$("[role=option]");
    await row.waitForDisplayed();
    // Text of a document stays text.
    await expect(row).toHaveText(
      expect.stringContaining("One leader takes every <b>write</b>."),
    );
    await expect(row).toHaveText(expect.stringContaining(name));
    await browser.keys("Enter");

    await search.waitForExist({ reverse: true });
    await $("main").$("p*=One leader takes every").waitForDisplayed();
  });
});
