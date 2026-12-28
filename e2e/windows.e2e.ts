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

const heading = () => $("main h1");
const text = () => $("main [contenteditable=true]");

/** Types at the end of the document in the window on screen. */
const write = async (words: string) => {
  await browser.execute(() => {
    const editor = document.querySelector<HTMLElement>(
      "main [contenteditable=true]",
    )!;
    editor.focus();
    getSelection()!.selectAllChildren(editor.querySelector("p")!);
    getSelection()!.collapseToEnd();
  });
  await browser.pause(100);
  for (const key of words) await browser.keys(key);
};

describe("a second window of the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const itemId = newId();
  const workspace = `Workspace ${workspaceId}`;
  const project = `Checkout ${projectId}`;

  before(async () => {
    await browser.switchToWindow("main");
    await call("create_workspace", { id: workspaceId, name: workspace });
    // With a second one there is a choice to make.
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: project, description: "" },
    });
    await call("create_item", {
      workspaceId,
      projectId,
      folderId: null,
      id: itemId,
      details: {
        title: "Notes",
        content: { kind: "document", text: "First line" },
      },
    });
    await reload();
    await $("main").$(`button*=${workspace}`).click();
    await $("main").$(`//*[@role='option'][contains(., '${project}')]`).click();
    await expect(heading()).toHaveText(project);
  });

  after(() => browser.switchToWindow("main"));

  it("should open with the project of the first one", async () => {
    await browser.keys(["Shift", "F4"]);
    await browser.waitUntil(
      async () => (await browser.getWindowHandles()).length === 2,
    );
    await browser.switchToWindow("window-2");
    await expect(heading()).toHaveText(project);
    expect(await $$("nav[aria-label='Open projects']").length).toBe(0);
  });

  it("should show what is written in the other one, and the other way round", async () => {
    for (const label of ["main", "window-2"]) {
      await browser.switchToWindow(label);
      await $("//*[@role='row'][contains(., 'Notes')]").click();
      await expect(text()).toHaveText("First line");
    }
    await write(" from the second");
    await browser.switchToWindow("main");
    await expect(text()).toHaveText(expect.stringContaining("from the second"));

    await write(" and the first");
    await browser.switchToWindow("window-2");
    await expect(text()).toHaveText(expect.stringContaining("and the first"));
  });

  it("should be locked like the first one", async () => {
    await browser.switchToWindow("window-2");
    const address = await browser.getUrl();
    expect(address).toMatch(/^tauri:\/\/localhost\//);
    const ran = await browser.execute(() => {
      const script = document.createElement("script");
      script.textContent = "window.ranInline = true";
      document.body.append(script);
      script.remove();
      location.href = "http://127.0.0.1:9/";
      return "ranInline" in window;
    });
    expect(ran).toBe(false);
    await browser.pause(500);
    expect(await browser.getUrl()).toBe(address);
  });

  it("should end alone", async () => {
    await browser.switchToWindow("window-2");
    await call("end_window", {}).catch(() => {});
    await browser.waitUntil(
      async () => (await browser.getWindowHandles()).length === 1,
    );
    await browser.switchToWindow("main");
    await expect(text()).toHaveText(expect.stringContaining("and the first"));
  });
});
