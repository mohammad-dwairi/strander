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

const row = (name: string) => $(`.//*[@role="row"][contains(., "${name}")]`);
/** How far the page is scrolled. */
const top = () =>
  browser.execute(() => {
    let element = document.querySelector("main p")?.parentElement;
    while (element && getComputedStyle(element).overflowY !== "auto")
      element = element.parentElement;
    return element?.scrollTop ?? 0;
  });

describe("the way back and forward in the built app", () => {
  before(async () => {
    await browser.switchToWindow("main");
    const workspaceId = newId();
    const projectId = newId();
    const name = `History ${workspaceId}`;
    await call("create_workspace", { id: workspaceId, name });
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
    for (const [title, count] of [
      ["Long one", 80],
      ["Short one", 1],
    ] as const)
      await call("create_item", {
        workspaceId,
        projectId,
        id: newId(),
        folderId: null,
        details: {
          title,
          content: {
            kind: "document",
            text: Array.from({ length: count }, (_, at) => `Line ${at}.`).join(
              "\n\n",
            ),
          },
        },
      });
    // What another file left open is not to be there.
    await browser.execute(() => localStorage.clear());
    await reload();
    await $("main").$(`button*=${name}`).click();
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await row("Long one").click();
    await $("main").$("p=Line 79.").waitForExist();
  });

  it("should lead back to where a page was scrolled, by the arrows and the keys", async () => {
    await browser.execute(() =>
      [...document.querySelectorAll("main p")].at(-10)!.scrollIntoView(),
    );
    await browser.waitUntil(async () => (await top()) > 500);
    const before = await top();
    await row("Short one").click();
    await $("main").$("p=Line 79.").waitForExist({ reverse: true });

    await $("button[aria-label=Back]").click();
    await $("main").$("p=Line 79.").waitForExist();
    await browser.waitUntil(async () => Math.abs((await top()) - before) < 3);

    await browser.keys(["Meta", "]"]);
    await $("main").$("p=Line 79.").waitForExist({ reverse: true });
    await browser.keys(["Meta", "["]);
    await $("main").$("p=Line 79.").waitForExist();
    await browser.waitUntil(async () => Math.abs((await top()) - before) < 3);
    await expect($("button[aria-label=Forward]")).toBeEnabled();
  });
});
