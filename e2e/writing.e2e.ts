import { $, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { enter } from "./enter";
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
    await reload();
    await enter(workspace);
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

  it("should have an answer and a folded note from its menu, and fold the note when it is left", async () => {
    const press = async (keys: readonly string[]) => {
      for (const key of keys) await browser.keys(key);
    };
    // Out of the list, onto an empty line.
    await press(["Enter", "Enter", ..."/answer", "Enter"]);
    await press([..."Does it hold?", "Enter", ..."Yes. By a margin.", "Enter"]);
    await press([..."- Confidence: high", "Enter", "Enter", "Enter"]);
    await press([..."/folded", "Enter", ..."More", "Enter", ..."Inside"]);

    const main = $("main");
    await expect(main.$("[data-verdict]")).toHaveText("Yes.");
    await expect(main.$("li[data-confidence=high]")).toBeDisplayed();
    await expect(main.$("p=Inside")).toBeDisplayed();
    await main.$("p=One leader takes every write.").click();
    await main.$("p=Inside").waitForDisplayed({ reverse: true });
    await main.$("button[aria-label='Show what is folded']").click();
    await main.$("p=Inside").waitForDisplayed();
    await main.$("span=Saved").waitForDisplayed();
    const { details } = (await call("read_item", {
      workspaceId,
      projectId,
      id,
    })) as { details: { content: { text: string } } };
    expect(details.content.text).toContain(
      "<!-- answer -->\n> **Does it hold?**\n>\n> Yes. By a margin.\n>\n> - Confidence: high\n\n> [!NOTE]- More\n> Inside\n\n| a |",
    );
  });

  it("should have a walkthrough that is written with Return alone", async () => {
    const main = $("main");
    await main.$("p=One leader takes every write.").click();
    await browser.keys("End");
    const press = async (keys: readonly string[]) => {
      for (const key of keys) await browser.keys(key);
    };
    await press(["Enter", ..."/walk", "Enter", ..."Ask", "Enter"]);
    await press([..."The shop asks.", "Enter", "Enter", ..."Answer"]);

    const steps = main.$("ol[aria-label=Walkthrough]");
    await expect(steps.$$("li")).toBeElementsArrayOfSize(2);
    await expect(steps.$("div*=Answer")).toBeDisplayed();
    await main.$("span=Saved").waitForDisplayed();
    const { details } = (await call("read_item", {
      workspaceId,
      projectId,
      id,
    })) as { details: { content: { text: string } } };
    expect(details.content.text).toContain(
      "takes every write.\n\n<!-- walkthrough -->\n1. **Ask**\n\n   The shop asks.\n\n2. **Answer**\n\n",
    );
  });

  it("should draw a diagram that is written as code, and have its code while the cursor is in it", async () => {
    const main = $("main");
    await main.$("p=One leader takes every write.").click();
    await browser.keys("End");
    for (const key of ["Enter", ..."/diagram", "Enter"])
      await browser.keys(key);

    const drawing = (first: string) =>
      main.$(`svg[aria-label="Diagram of ${first}, Is it right?, Next step"]`);
    await drawing("First step").waitForDisplayed();
    // Its first words are selected, to be written over.
    for (const key of "Ask") await browser.keys(key);
    await drawing("Ask").waitForDisplayed();
    const code = main.$("code*=flowchart LR");
    await expect(code).toBeDisplayed();
    await main.$("p=One leader takes every write.").click();
    await code.waitForDisplayed({ reverse: true });
    await expect(drawing("Ask")).toBeDisplayed();
    await drawing("Ask").click();
    await code.waitForDisplayed();
    await main.$("span=Saved").waitForDisplayed();
    const { details } = (await call("read_item", {
      workspaceId,
      projectId,
      id,
    })) as { details: { content: { text: string } } };
    expect(details.content.text).toContain(
      "takes every write.\n\n```mermaid\nflowchart LR\n  A[Ask] --> B{Is it right?}\n",
    );
  });

  it("should have a table that is written in its cells, and shown as a chart", async () => {
    const main = $("main");
    const choose = async (name: string) => {
      const item = $(`.//*[@role="menuitem"][contains(., "${name}")]`);
      await item.waitForDisplayed();
      await item.click();
    };
    await main.$("td=1").click();
    await browser.keys("End");
    await browser.keys("2");
    await main.$("td=12").waitForDisplayed();
    await browser.keys(["Shift", "F10"]);
    await choose("Add column after");
    // The menu gives the focus back to the cell.
    await browser.pause(200);
    await browser.keys("5");
    await main.$("td=5").waitForDisplayed();
    await browser.keys(["Shift", "F10"]);
    await choose("Show as");
    await choose("Bars");

    await main.$("figure").waitForDisplayed();
    await expect(main.$("td=12")).toBeDisplayed();
    await main.$("p=One leader takes every write.").click();
    await main.$("td=12").waitForDisplayed({ reverse: true });
    // The number of each bar, beside each other.
    await expect(main.$("figure")).toHaveText("125");
    await main.$("span=Saved").waitForDisplayed();
    const { details } = (await call("read_item", {
      workspaceId,
      projectId,
      id,
    })) as { details: { content: { text: string } } };
    expect(details.content.text).toContain(
      "<!-- chart: bars -->\n| a | |\n| - | - |\n| 12 | 5 |",
    );
  });
});
