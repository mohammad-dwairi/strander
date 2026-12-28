import { $, $$, browser, expect } from "@wdio/globals";
import { v7 as newId } from "uuid";
import { hostileSamples } from "../src/components/markdown/hostile.ts";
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

describe("a canvas in the built app", () => {
  const workspaceId = newId();
  const projectId = newId();
  const id = newId();
  const workspace = `Workspace ${workspaceId}`;
  const name = `Project ${projectId}`;
  const cards = hostileSamples.map(({ text }, at) => ({
    type: "text",
    id: newId(),
    x: (at % 8) * 300,
    y: Math.floor(at / 8) * 200,
    width: 260,
    height: 120,
    colour: at % 2 === 0 ? "red" : null,
    text,
  }));
  /** The same texts again on pages, beside the cards: a board that is shown from farther away draws no text. */
  const pages = cards.map((card, at) => ({
    ...card,
    type: "page",
    id: newId(),
    x: card.x + 20,
    paper: at % 2 === 0 ? "light" : "dark",
  }));
  const edge = {
    id: newId(),
    fromNode: cards[0].id,
    fromSide: "right",
    fromEnd: "none",
    toNode: cards[1].id,
    toSide: "left",
    toEnd: "arrow",
    colour: "cyan",
    label: "<img src=x onerror=alert(1)>",
    style: "dashed",
    fromLabel: "",
    toLabel: "<svg onload=alert(1)>",
    bends: [],
  };
  const shape = {
    type: "shape",
    id: newId(),
    x: 0,
    y: -300,
    width: 300,
    height: 120,
    colour: null,
    shape: "class",
    name: "<script>window.hostile = true</script>",
    stereotype: "<b>bold</b>",
    fields: ["<img src=x onerror='window.hostile = true'>"],
    methods: [],
  };
  const lastCard = async () => {
    const item = await call("read_item", { workspaceId, projectId, id });
    const { details } = item as {
      details: { content: { nodes: typeof cards } };
    };
    return details.content.nodes.at(-1)!;
  };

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
        title: "Hostile canvas",
        content: {
          kind: "canvas",
          nodes: [shape, ...pages, ...cards],
          edges: [edge],
        },
      },
    });
    await reload();
    await $("main").$(`button*=${workspace}`).click();
    await $("main").$(`//*[@role='option'][contains(., '${name}')]`).click();
    await $("main").$("button*=Hostile canvas").click();
    await $("[aria-label=Board]").waitForDisplayed();
  });

  after(() =>
    call("delete_project", { workspaceId, id: projectId, revision: 1 }),
  );

  it("should fit on the screen, with every card in its place", async () => {
    // The places and the zoom are styles that the content policy has to leave to the page.
    const isInPlace = await browser.execute(
      (first, last) => {
        const boxOf = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const board = boxOf("[aria-label=Board]");
        const one = boxOf(`[data-part="${first}"][role=group]`);
        const other = boxOf(`[data-part="${last}"][role=group]`);
        return (
          one.left > board.left &&
          one.top > board.top &&
          other.bottom < board.bottom &&
          other.top > one.bottom
        );
      },
      cards[0].id,
      cards.at(-1)!.id,
    );
    expect(isInPlace).toBe(true);
    expect(await $$("[aria-label=Board] path").length).toBeGreaterThan(0);
  });

  it("should draw every hostile text, and nothing in it should act", async () => {
    await expect($("[aria-label=Board]")).toHaveText(
      expect.stringContaining(edge.label),
    );
    for (const words of [edge.toLabel, shape.name, shape.fields[0]])
      await expect($("[aria-label=Board]")).toHaveText(
        expect.stringContaining(words),
      );
    const found = await browser.execute(() => ({
      acted: "hostile" in window,
      path: location.pathname,
      elements: [
        ...document.querySelectorAll(
          "[aria-label=Board] :is(a, img, script, iframe, form, svg[onload], meta, style, [style*=fixed])",
        ),
      ].map(({ outerHTML }) => outerHTML),
    }));
    expect(found).toEqual({ acted: false, path: "/", elements: [] });
  });

  it("should move with the hand, and show it", async () => {
    const isAt = () =>
      browser.execute(
        (id) =>
          document.querySelector(`[data-part="${id}"]`)!.getBoundingClientRect()
            .left,
        cards[0].id,
      );
    const before = await isAt();
    await $("button[aria-label=Hand]").click();
    expect((await $("[aria-label=Board]").getCSSProperty("cursor")).value).toBe(
      "grab",
    );
    await $("[aria-label=Board]").dragAndDrop({ x: 60, y: 40 });
    await browser.waitUntil(async () => (await isAt()) > before + 40);
    await browser.keys("v");

    await expect($("button[aria-label=Select]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("should take a new card that is written and moved", async () => {
    await $("button[aria-label='Add a card']").click();
    await browser.keys("Enter");
    await browser.waitUntil(() =>
      browser.execute(
        () => document.activeElement?.getAttribute("aria-label") === "Card",
      ),
    );
    for (const key of "Pays **now**") await browser.keys(key);
    await $("strong=now").waitForDisplayed();
    await browser.keys("Escape");
    await browser.waitUntil(
      async () => (await lastCard()).text === "Pays **now**",
    );
    const { x } = await lastCard();

    await browser.keys("ArrowRight");

    await browser.waitUntil(async () => (await lastCard()).x === x + 20);
  });

  it("should take a new sheet with the texture of paper, and follow what is written", async () => {
    await $("button[aria-label='Add a sheet']").click();
    await browser.keys("Enter");
    const isWritten = () =>
      browser.execute(
        () => document.activeElement?.getAttribute("aria-label") === "Sheet",
      );
    await browser.waitUntil(isWritten);
    for (const key of "## Notes") await browser.keys(key);
    for (let line = 0; line < 45; line++) await browser.keys("Enter");
    await browser.keys("x");
    await browser.waitUntil(async () => (await lastCard()).text.endsWith("x"));

    const { height, text } = await lastCard();
    expect(text.startsWith("## Notes")).toBe(true);
    expect(height).toBeGreaterThan(1080);
    // The content policy has to let the picture of the paper through.
    const { isPaper, isInSight } = await browser.execute(async () => {
      const boxOf = (element: Element) => element.getBoundingClientRect();
      const field = document.activeElement!;
      const sheet = field.closest("[data-paper]")!;
      const [, address] = /url\("(.+?)"\)/.exec(
        getComputedStyle(sheet).backgroundImage,
      )!;
      const picture = new Image();
      picture.src = address;
      await picture.decode();
      const board = boxOf(document.querySelector("[aria-label=Board]")!);
      const last = boxOf(field.lastElementChild!);
      return {
        isPaper: picture.naturalWidth > 0,
        isInSight: last.top > board.top && last.bottom < board.bottom,
      };
    });
    expect(isPaper).toBe(true);
    expect(isInSight).toBe(true);
    await browser.keys("Escape");
  });

  it("should draw a diagram and a sequence of texts, laid out", async () => {
    const add = async (text: string) => {
      await $("button[aria-label='Add a shape']").click();
      await $(
        "//*[@role='menuitem'][contains(., 'Diagram from text')]",
      ).click();
      const field = $("[role=dialog] textarea");
      await field.waitForDisplayed();
      await field.setValue(text);
      await $("[role=dialog]").$("button=Add diagram").click();
      await $("[role=dialog]").waitForExist({ reverse: true });
    };
    await add("flowchart TD\nfirst --> second");
    await add("sequenceDiagram\nAda->>Bob: Hello");

    await $("svg[aria-label='Sequence of Ada, Bob']").waitForExist();
    const isBelow = await browser.execute(() => {
      const top = (name: string) =>
        document
          .querySelector(`[aria-label="Step: ${name}"]`)!
          .getBoundingClientRect().top;
      return top("second") > top("first");
    });
    expect(isBelow).toBe(true);
  });
});
