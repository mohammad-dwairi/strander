import { $, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { hostileSamples } from "../src/components/markdown/hostile";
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

describe("a document that is presented in the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const id = newId();
  const workspace = `Workspace ${workspaceId}`;
  const name = `Project ${projectId}`;
  const text = [
    "An opening.",
    "<!-- pagebreak -->",
    "After the break.",
    "## Hostile",
    ...hostileSamples.map(({ text }) => text),
  ].join("\n\n");
  const dialog = () => $("[role=dialog]");
  const place = () => dialog().$("[role=status]").getAttribute("aria-label");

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
        title: "Presented document",
        // As it was saved before a document said where a new screen starts.
        content: { kind: "document", text },
      },
    });
    await reload();
    await $("main").$(`button*=${workspace}`).click();
    await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
    await $("main").$("button*=Presented document").click();
    await $("main").$("[data-screen-break]").waitForDisplayed();
  });

  after(() =>
    call("delete_project", { workspaceId, id: projectId, revision: 1 }),
  );

  it("should fill the window, one screen at a time, and nothing in it should act", async () => {
    await $("main").$("button[aria-label=More]").click();
    await $("//*[@role='menuitem'][starts-with(., 'Present')]").click();
    await dialog().$("p=An opening.").waitForDisplayed();
    expect(await place()).toMatch(/^Screen 1 of /);

    await browser.keys("ArrowRight");
    await dialog().$("p=After the break.").waitForDisplayed();
    await browser.keys("ArrowRight");
    await dialog().$("h2=Hostile").waitForDisplayed();
    for (let more = 0; more < 40; more += 1) await browser.keys("ArrowRight");

    const found = await browser.execute(() => ({
      acted: "hostile" in window,
      path: location.pathname,
      elements: [
        ...document.querySelectorAll(
          "[role=dialog] :is(a, img, script, iframe, form, svg[onload], meta, style, [style*=fixed])",
        ),
      ].map(({ outerHTML }) => outerHTML),
      fills:
        document.querySelector("[role=dialog]")!.clientHeight === innerHeight,
    }));
    expect(found).toEqual({
      acted: false,
      path: "/",
      elements: [],
      fills: true,
    });

    await browser.keys("Escape");
    await dialog().waitForExist({ reverse: true });
    expect(
      await call("read_item", { workspaceId, projectId, id }),
    ).toMatchObject({
      revision: 1,
      details: { content: { text, screens: "headings" } },
    });
  });
});
