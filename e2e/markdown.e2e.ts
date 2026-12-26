import { $, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { hostileSamples } from "../src/components/markdown/hostile.ts";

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

describe("a hostile document in the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const workspace = `Workspace ${workspaceId}`;
  const name = `Project ${projectId}`;
  const text = [
    ...hostileSamples.map(({ text }) => text),
    // Over the length from which a text is read in the worker, which the content policy has to allow.
    "word ".repeat(1000),
    "**The end**",
  ].join("\n\n");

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
        title: "Hostile document",
        content: { kind: "document", text },
      },
    });
    await browser.refresh();
    await $("main").$(`button*=${workspace}`).click();
    await $("main").$("button=Projects").click();
    await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
    await $("main").$("button*=Hostile document").click();
  });

  after(() =>
    call("delete_project", { workspaceId, id: projectId, revision: 1 }),
  );

  it("should be drawn to its end, and nothing in it should act", async () => {
    await $("main").$("strong=The end").waitForDisplayed();

    const found = await browser.execute(() => ({
      acted: "hostile" in window,
      path: location.pathname,
      elements: [
        ...document.querySelectorAll(
          "main :is(a, img, script, iframe, form, svg[onload], meta, style, [style*=fixed]):not(.ProseMirror-separator)",
        ),
      ].map(({ outerHTML }) => outerHTML),
      display: getComputedStyle(document.body).display,
    }));
    expect(found).toEqual({
      acted: false,
      path: "/",
      elements: [],
      display: expect.not.stringMatching("none"),
    });
  });
});
