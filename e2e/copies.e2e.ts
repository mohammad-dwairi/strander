import { $, $$, browser, expect } from "@wdio/globals";
import { mkdir, readFile, rm } from "node:fs/promises";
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

/** Where the build that is tested says that the person wants a copy. */
const FOLDER = "/tmp/strander-e2e-files/saved";

const workspaceId = newId();

const projectId = newId();

const boardId = newId();

const ids = { flow: newId(), other: newId(), page: newId() };

/** The text of a file once it is there. */
async function saved(name: string) {
  let text = "";
  await browser.waitUntil(async () => {
    text = await readFile(`${FOLDER}/${name}`, "utf8").catch(() => "");
    return text !== "";
  });
  return text;
}

describe("a copy for others in the built app", () => {
  const openCopy = async () => {
    await $("button[aria-label=More]").click();
    await $(`.//*[@role="menuitem"][contains(., "Save a copy")]`).click();
    await $("[aria-label='The copy']").waitForDisplayed();
  };

  before(async () => {
    await rm(FOLDER, { recursive: true, force: true });
    await mkdir(FOLDER, { recursive: true });
    await browser.switchToWindow("main");
    const name = `Copies ${workspaceId}`;
    await call("create_workspace", { id: workspaceId, name });
    await call("create_project", {
      workspaceId,
      id: projectId,
      details: { name: "Checkout speed", description: "" },
    });
    const tracker = { workspaceId, projectId, id: boardId };
    await call("create_tracker", {
      tracker,
      key: "PAY",
      details: { name: "Payments", usesSprints: false },
    });
    for (const title of ["Price the basket", "Send *receipts*"])
      await call("create_ticket", {
        tracker,
        id: newId(),
        start: { kind: "story", title, partOf: null },
        properties: [],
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
      ...{ id: newId(), type: "text", x, y: 0, width: 200, height: 80, text },
    });
    await make(ids.flow, "The flow", {
      kind: "canvas",
      nodes: [card("Basket", 0), card("Paid", 320)],
      edges: [],
    });
    await make(ids.other, "Load test", {
      kind: "document",
      text: "It held for an hour.\n\n- Twice\n- As many",
    });
    await make(ids.page, "Numbers", {
      kind: "page",
      html: '<h1>Under "400" ms</h1>',
    });
    await make(newId(), "How it works", {
      kind: "document",
      text: [
        `Read [the test](strander://item/${ids.other}) first, **please**.`,
        `[Payments](strander://tracker/${boardId})`,
        `[The flow](strander://item/${ids.flow})`,
        `[Load test](strander://item/${ids.other})`,
        `[Numbers](strander://item/${ids.page})`,
        "```mermaid\nflowchart TB\n  a[Count] --> b[Take the money]\n```",
        "The end.",
      ].join("\n\n"),
    });
    await browser.execute(() => localStorage.clear());
    await reload();
    await enter(name);
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click();
    await $(`.//*[@role="row"][contains(., "How it works")]`).click();
    await $("section[aria-label='Payments']").waitForDisplayed();
  });

  it("should be one web page with all that it shows, and nothing that leads back", async () => {
    await openCopy();
    // Nobody can see where a sealed page ends but the person, who says how high it is.
    const heights = await $$("input[type=range]").filter((one) =>
      one.isDisplayed(),
    );
    expect(heights).toHaveLength(1);
    // The keys of the driver do nothing to a slider, so it is moved as the browser would tell of it.
    await browser.execute((slider) => {
      const { set } = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!;
      set!.call(slider, "6000");
      (slider as unknown as HTMLElement).dispatchEvent(
        new Event("input", { bubbles: true }),
      );
    }, heights[0]);
    await $("button=Save web page…").click();
    const page = await saved("How it works.html");

    for (const shown of [
      "Price the basket",
      "Basket",
      "It held for an hour.",
      "&lt;h1&gt;Under &quot;400&quot; ms&lt;/h1&gt;",
      "As of ",
      "--page-height: 6000px",
      'aria-label="Diagram of Count, Take the money"',
      "@media print",
      ":where(body){margin:0 auto}",
      "The end.",
    ])
      expect(page).toContain(shown);
    // What it is made with stays here: an id would say something about the records, and an address leads nowhere.
    expect(page).not.toMatch(
      /strander:|page:\/\/|<script|<button|<input|<link/,
    );
    for (const id of [workspaceId, projectId, boardId, ...Object.values(ids)])
      expect(page).not.toContain(id);
    expect(page).toContain("default-src 'none'");
    await $("button=Save web page…").waitForExist({ reverse: true });
  });

  it("should be Markdown without what the person left out", async () => {
    await openCopy();
    await $(`.//label[contains(., "Markdown")]`).click();
    await $(`.//label[contains(., "The flow")]`).click();
    await $("button=Save Markdown…").click();
    const text = await saved("How it works.md");

    expect(text).toMatch(
      /^# How it works\n\nRead the test first, \*\*please\*\*\./,
    );
    expect(text).toMatch(/> \*\*Payments\*\*, as of \d+ \w+ \d{4}\n>/);
    expect(text).toContain("> - PAY-2 Send \\*receipts\\* (To do)");
    expect(text).toContain("> It held for an hour.\n>\n> - Twice\n> - As many");
    expect(text).not.toMatch(/The flow|strander:/);
    expect(text).toMatch(/\n\nThe end\.\n$/);
  });

  it("should show for paper the lines that the paper will have", async () => {
    await openCopy();
    await $(`.//label[contains(., "PDF or paper")]`).click();
    // The width of the text on A4. In print it is said by the same rule, and not by the paper.
    const width = await browser.execute(
      () =>
        document.querySelector<HTMLElement>("[aria-label='The copy'] section")!
          .offsetWidth,
    );
    expect(width).toBeGreaterThan(640);
    expect(width).toBeLessThanOrEqual(656);
    await $("button=Cancel").click();
  });
});
