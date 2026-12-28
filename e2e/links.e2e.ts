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

const workspaceId = newId();
const projectId = newId();
const boardId = newId();
const flowId = newId();
const id = newId();
const other = newId();

const part = (name: string) => $("main").$(`section[aria-label="${name}"]`);
const textOf = async (id: string) => {
  const item = (await call("read_item", { workspaceId, projectId, id })) as {
    details: { content: { text: string } };
  };
  return item.details.content.text;
};

describe("what a document leads to in the built app", () => {
  before(async () => {
    await browser.switchToWindow("main");
    const name = `Links ${workspaceId}`;
    await call("create_workspace", { id: workspaceId, name });
    await call("create_workspace", { id: newId(), name: "Another" });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
    const tracker = { workspaceId, projectId, id: boardId };
    const board = (await call("create_tracker", {
      tracker,
      key: "PAY",
      details: { name: "Payments", usesSprints: false },
    })) as { columns: { id: string }[] };
    const done = { name: "column", value: board.columns.at(-1)!.id };
    for (const [title, properties] of [
      ["Take cards", [done]],
      ["Price the basket in one request", []],
      ["Send receipts", []],
    ] as const)
      await call("create_ticket", {
        tracker,
        id: newId(),
        start: { kind: "story", title, partOf: null },
        properties,
        spot: { beforeId: null },
      });
    const make = (id: string, title: string, content: object) =>
      call("create_item", {
        workspaceId,
        projectId,
        id,
        folderId: null,
        details: { title, content },
      });
    const card = (text: string, x: number) => ({
      id: newId(),
      type: "text",
      x,
      y: 0,
      width: 200,
      height: 80,
      text,
    });
    await make(flowId, "The flow", {
      kind: "canvas",
      nodes: [card("Basket", 0), card("Paid", 320)],
      edges: [],
    });
    await make(other, "Load test", {
      kind: "document",
      text: `It held for an hour.\n\n[How it works](strander://item/${id})`,
    });
    await make(id, "How it works", {
      kind: "document",
      text: [
        `Read [the test](strander://item/${other}) first.`,
        `[Payments](strander://tracker/${boardId})`,
        `[The flow](strander://item/${flowId})`,
        `[Load test](strander://item/${other})`,
        `[Old plan](strander://item/${newId()})`,
        "The end.",
      ].join("\n\n"),
    });
    await reload();
    await $("main").$(`button*=${name}`).click();
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await $(`.//*[@role="row"][contains(., "How it works")]`).click();
    await part("Payments").waitForDisplayed();
  });

  it("should show a tracker, a canvas and a document where a link stands alone", async () => {
    await part("Payments")
      .$("li*=Price the basket in one request")
      .waitForDisplayed();
    await expect(part("Payments").$$("li")).toBeElementsArrayOfSize(2);
    await part("The flow").$("p*=Basket").waitForDisplayed();
    await part("Load test").$("p=It held for an hour.").waitForDisplayed();
    await expect(part("Old plan")).toHaveText(
      expect.stringContaining("not in the workspace any more"),
    );
    // The two documents lead to each other, and neither is drawn without end.
    await expect($$("main section section")).toBeElementsArrayOfSize(0);
    await expect($("main").$("[data-record]")).toHaveText("the test");
  });

  it("should find what to link to, and show it as a card or a link", async () => {
    await browser.execute(() => {
      const editor = document.querySelector<HTMLElement>(
        "main [contenteditable=true]",
      )!;
      editor.focus();
      getSelection()!.collapse(editor.lastElementChild!.firstChild, 8);
    });
    await browser.pause(100);
    await browser.keys("Enter");
    for (const key of "/link") await browser.keys(key);
    await browser.keys("Enter");
    await $("[role=dialog]").waitForDisplayed();
    for (const key of "checkout") await browser.keys(key);
    await $(
      `.//*[@role="menuitem"][contains(., "Checkout speed")]`,
    ).waitForDisplayed();
    await browser.keys("Enter");

    const card = part("Checkout speed");
    await card.waitForDisplayed();
    await card.moveTo();
    await card.$("button[aria-label='Show as link']").click();
    await card.waitForExist({ reverse: true });
    await $("main").$("span=Saved").waitForDisplayed();
    expect(await textOf(id)).toContain(
      `The end.\n\n[Checkout speed](strander://project/${projectId}?as=link)`,
    );
  });

  it("should open what a card shows", async () => {
    await part("Payments").$("button=Payments").click();

    await $("button[aria-label='Close Payments']").waitForDisplayed();
  });
});
