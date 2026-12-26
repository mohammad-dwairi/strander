import { $, browser, expect } from "@wdio/globals";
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

describe("a document that is written in the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const id = newId();
  const workspace = `Workspace ${workspaceId}`;
  const name = `Project ${projectId}`;
  const text = "One leader takes every write.\n\n| a |\n|---|\n| 1 |";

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
      id,
      folderId: null,
      details: {
        title: "Written document",
        content: { kind: "document", text },
      },
    });
    await browser.refresh();
    await $("main").$(`button*=${workspace}`).click();
    await $("main").$("button=Projects").click();
    await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
    await $("main").$("button*=Written document").click();
  });

  after(() =>
    call("delete_project", { workspaceId, id: projectId, revision: 1 }),
  );

  it("should take what is typed, and keep the rest sign for sign", async () => {
    const line = $("main").$("p=One leader takes every write.");
    await line.waitForDisplayed();
    await $("main").$("td=1").waitForDisplayed();
    // The cursor goes to the end of the first line, and Return makes another block under it.
    await browser.execute(() => {
      const editor = document.querySelector<HTMLElement>(
        "main [contenteditable=true]",
      )!;
      editor.focus();
      getSelection()!.collapse(editor.querySelector("p")!.firstChild, 29);
    });
    await browser.pause(100);

    await browser.keys("Enter");
    for (const key of "- [Raft](https://web.invalid/raft) is **it**")
      await browser.keys(key);

    await $("main").$("li*=Raft").$("strong=it").waitForDisplayed();
    await $("main").$("span=Saved").waitForDisplayed();
    const item = await call("read_item", { workspaceId, projectId, id });
    expect(item).toMatchObject({
      details: {
        content: {
          text: "One leader takes every write.\n\n- [Raft](https://web.invalid/raft) is **it**\n\n| a |\n|---|\n| 1 |",
        },
      },
    });
  });
});
