import { mockIPC } from "@tauri-apps/api/mocks";
import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { beforeEach, describe, expect, it } from "vitest";
import { hostileSamples } from "../../components/markdown/__tests__/hostile";
import type { Canvas } from "../../ipc/types/canvas";
import type { CanvasNode } from "../../ipc/types/canvas-node";
import type { Item } from "../../ipc/types/item";
import type { ItemChange } from "../../ipc/types/item-change";
import type { ItemDetails } from "../../ipc/types/item-details";
import type { ItemOfPlace } from "../../ipc/types/item-of-place";
import type { NewItem } from "../../ipc/types/new-item";
import { App } from "../start/app";

const dates = {
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

const id = (last: number) =>
  `0193b5e2-7c4a-7d3e-9f21-${last.toString().padStart(12, "0")}`;

const acme = {
  id: id(1),
  revision: 1,
  name: "Personal",
  isPersonal: true,
  ...dates,
};

const checkout = {
  id: id(2),
  workspaceId: acme.id,
  revision: 1,
  colour: "teal",
  details: { name: "Checkout speed", description: "" },
  ...dates,
};

const item = (last: number, details: ItemDetails): Item => ({
  id: id(last),
  projectId: checkout.id,
  folderId: null,
  place: last,
  revision: 1,
  details,
  format: [],
  ...dates,
});

const raft = item(10, {
  title: "Raft in one page",
  content: {
    kind: "document",
    text: "One leader takes every write.",
    screens: "headings",
  },
});

const card = (last: number, x: number, text: string): CanvasNode => ({
  type: "text",
  id: id(last),
  x,
  y: 0,
  width: 260,
  height: 80,
  colour: null,
  text,
});

const page = (last: number, x: number, text: string): CanvasNode => ({
  ...(card(last, x, text) as Extract<CanvasNode, { type: "text" }>),
  type: "page",
  width: 760,
  height: 1080,
  paper: "dark",
});

let kept: Item[];

/** Puts a canvas with these on it into the project. */
function draw(nodes: CanvasNode[], edges: Canvas["edges"] = []) {
  const content = {
    kind: "canvas",
    nodes,
    edges,
    background: "dots",
  } as const;
  kept = [raft, item(11, { title: "How it works", content })];
}

const now = () => kept[1].details.content as Canvas;

beforeEach(() => {
  localStorage.clear();
  mockIPC((command, payload) => {
    const { args } = payload as { args: unknown };
    const at = () => kept.find(({ id }) => id === (args as ItemOfPlace).id)!;
    switch (command) {
      case "list_workspaces":
        return [acme];
      case "list_projects":
        return [checkout];
      case "read_last_saved":
        return { at: null };
      case "list_folders":
      case "list_recent_items":
      case "list_announcements":
      case "list_pins":
      case "list_reminders":
        return [];
      case "list_items":
        return kept
          .filter((i) => i.projectId === (args as ItemOfPlace).projectId)
          .map(({ id, folderId, place, revision, details, updatedAt }) => ({
            id,
            folderId,
            place,
            revision,
            updatedAt,
            kind: details.content.kind,
            title: details.title,
            linked: [],
          }));
      case "read_item":
        return at();
      case "create_item": {
        const { id, projectId, details } = args as NewItem;
        kept = [...kept, { ...item(0, details), id, projectId }];
        return kept.at(-1);
      }
      case "change_item": {
        const { details } = args as ItemChange;
        const before = at();
        const changed = { ...before, details, revision: before.revision + 1 };
        kept = kept.map((other) => (other === before ? changed : other));
        return changed;
      }
    }
  });
});

// Nothing is laid out here, so nothing is at the pointer.
document.elementFromPoint = () => null;

document.elementsFromPoint = () => [];

const user = userEvent.setup();

const board = () => screen.getByRole("group", { name: "Board" });

const part = (name: string | RegExp) =>
  within(board()).getByRole("group", { name });

const saved = () => screen.findByText("Saved");

/** Presses on a part of the board, and lets go. */
const press = (element: Element, more: object = {}) => {
  fireEvent.pointerDown(element, { button: 0, isPrimary: true, ...more });
  fireEvent.pointerUp(element, { button: 0, isPrimary: true, ...more });
};

async function show() {
  render(<App />);
  await user.click(
    await screen.findByRole("option", { name: /Checkout speed/ }),
  );
  await user.click(await screen.findByRole("row", { name: "How it works" }));
  return screen.findByRole("group", { name: "Board" });
}

/** Lets the clipboard tell of a copy, a cut or a paste, as a browser does. */
function clip(type: "copy" | "cut" | "paste", text = "", html = "") {
  const kept = new Map([
    ["text/plain", text],
    ["text/html", html],
  ]);
  const clipboardData = {
    getData: (type: string) => kept.get(type) ?? "",
    setData: (type: string, text: string) => kept.set(type, text),
  };
  const event = createEvent[type](document.activeElement!, { clipboardData });
  fireEvent(document.activeElement!, event);
  return kept.get("text/plain")!;
}

describe("a canvas", () => {
  it("should be created by name, as any other item is", async () => {
    draw([]);
    await show();
    await user.keyboard("{Meta>}n{/Meta}");
    await user.click(screen.getByRole("menuitem", { name: "New canvas" }));
    await user.type(
      within(screen.getByRole("dialog")).getByRole("textbox", { name: "Name" }),
      "Sketch{Enter}",
    );

    await screen.findByRole("heading", { level: 1, name: "Sketch" });
    expect(kept.at(-1)!.details).toEqual({
      title: "Sketch",
      content: { kind: "canvas", nodes: [], edges: [], background: "dots" },
    });
    expect(screen.getByText(/Double-click anywhere/)).toBeDefined();
  });

  it("should take a card where it is double-clicked, and save its text", async () => {
    draw([]);
    await user.dblClick(await show());
    await user.click(await screen.findByRole("textbox", { name: "Card" }));
    await user.paste("Pays **now**");
    await saved();
    await user.keyboard("{Escape}");

    expect(now().nodes).toMatchObject([{ type: "text", text: "Pays **now**" }]);
    expect(part("Card: Pays **now**")).toBe(document.activeElement);
    expect(screen.queryByRole("textbox", { name: "Card" })).toBeNull();
  });

  it("should show what an item says, and take a change of it there", async () => {
    draw([{ ...card(20, 0, ""), type: "item", itemId: raft.id } as CanvasNode]);
    await show();
    const shown = part("Document: Raft in one page");
    await within(shown).findByText("One leader takes every write.");

    await user.dblClick(shown);
    await user.click(await within(shown).findByRole("textbox"));
    await user.paste("Always. ");
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(kept[0].details.content).toMatchObject({
        text: expect.stringContaining("Always. ") as string,
      }),
    );
  });

  it("should say so when an item that it shows was deleted", async () => {
    draw([{ ...card(20, 0, ""), type: "item", itemId: id(99) } as CanvasNode]);
    await show();

    expect(
      within(part("Item that is gone")).getByText(
        "What this card showed was deleted.",
      ),
    ).toBeDefined();
  });

  it("should add an item that is found by its name", async () => {
    draw([]);
    await show();
    await user.click(screen.getByRole("button", { name: "Add an item" }));
    await user.keyboard("raft");
    await user.click(await screen.findByRole("menuitem", { name: /Raft/ }));

    await waitFor(() =>
      expect(now().nodes).toMatchObject([{ type: "item", itemId: raft.id }]),
    );
  });
});

describe("the keys of a canvas", () => {
  beforeEach(() => draw([card(20, 0, "One"), card(21, 400, "Two")]));

  it("should move, remove and bring back what is chosen", async () => {
    await show();
    press(part("Card: One"));
    await user.keyboard("{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(now().nodes[0].x).toBe(40));

    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("group", { name: "Card: One" })).toBeNull();
    await user.keyboard("{Meta>}z{/Meta}");
    expect(part("Card: One")).toBeDefined();
    await user.keyboard("{Meta>}z{/Meta}");

    await waitFor(() => expect(now().nodes[0].x).toBe(0));
  });

  it("should reach every card, and write in the one that has the focus", async () => {
    await show();
    board().focus();

    await user.tab();
    expect(part("Card: One")).toBe(document.activeElement);
    await user.tab();
    await user.keyboard("{Enter}");

    expect(
      within(part("Card: Two")).getByRole("textbox", { name: "Card" }),
    ).toBeDefined();
  });

  it("should copy cards, and take nothing but the words of a page", async () => {
    await show();
    await user.keyboard("{Escape}");
    board().focus();
    await user.keyboard("{Meta>}a{/Meta}");
    const words = clip("copy");
    expect(words).toBe("One\n\nTwo");

    clip("paste", words);
    await waitFor(() => expect(now().nodes).toHaveLength(4));
    clip("paste", "Plain", "<b onclick='alert()'>Rich</b>");

    await waitFor(() =>
      expect(now().nodes.at(-1)).toMatchObject({ text: "Plain" }),
    );
  });
});

describe("the tools of a canvas", () => {
  const tool = (name: string) => screen.getByRole("button", { name });
  const isOn = (name: string) =>
    tool(name).getAttribute("aria-pressed") === "true";
  /** Drags the pointer over the board, from one place to another. */
  const drag = (
    from: Element,
    [x, y]: [number, number],
    [toX, toY]: [number, number],
  ) => {
    const at = { clientX: toX, clientY: toY, buttons: 1 };
    fireEvent.pointerDown(from, { button: 0, clientX: x, clientY: y });
    fireEvent.pointerMove(window, at);
    fireEvent.pointerUp(window, at);
  };
  const placeOfAll = () =>
    (board().firstElementChild as HTMLElement).style.transform;

  it("should be taken by their keys, also after a press in a bar", async () => {
    draw([card(20, 0, "One")]);
    (await show()).focus();
    expect(isOn("Select")).toBe(true);

    await user.keyboard("h");
    expect(isOn("Hand")).toBe(true);
    await user.keyboard("{Escape}");
    expect(isOn("Select")).toBe(true);
    await user.click(tool("Zoom in"));
    await user.keyboard("r");
    expect(isOn("Add a step")).toBe(true);
    expect(screen.getByText(/^Step: click to place it/)).toBeDefined();
    // The same key on a keyboard for Arabic.
    fireEvent.keyDown(board(), { key: "ر", code: "KeyV" });

    expect(isOn("Select")).toBe(true);
  });

  it("should leave the letters to a text", async () => {
    draw([]);
    await user.dblClick(await show());
    await user.click(await screen.findByRole("textbox", { name: "Card" }));
    await user.keyboard("hand");

    await waitFor(() => expect(now().nodes).toMatchObject([{ text: "hand" }]));
    expect(isOn("Select")).toBe(true);
  });

  it("should take the whole board along with the hand, and with the space bar", async () => {
    draw([card(20, 0, "One")]);
    (await show()).focus();
    await user.click(tool("Hand"));
    const before = placeOfAll();
    drag(part("Card: One"), [10, 10], [60, 30]);
    const after = placeOfAll();
    expect(after).not.toBe(before);

    await user.click(tool("Select"));
    fireEvent.keyDown(board(), { key: " " });
    drag(part("Card: One"), [10, 10], [60, 30]);
    fireEvent.keyUp(board(), { key: " " });

    expect(placeOfAll()).not.toBe(after);
    expect(board().dataset.tool).toBe("select");
    expect(now().nodes[0]).toMatchObject({ x: 0, y: 0 });
  });

  it("should make a shape as large as it is dragged, and then choose again", async () => {
    draw([]);
    (await show()).focus();
    await user.keyboard("r");
    drag(board(), [100, 100], [400, 300]);
    await user.click(
      await screen.findByRole("textbox", { name: "Name of the shape" }),
    );
    await user.paste("Pay");

    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { shape: "process", name: "Pay", width: 300, height: 200 },
      ]),
    );
    expect(isOn("Select")).toBe(true);
  });

  it("should draw a line from one card to another", async () => {
    draw([card(20, 0, "One"), card(21, 400, "Two")]);
    (await show()).focus();
    await user.keyboard("a");
    const elementsFromPoint = document.elementsFromPoint;
    document.elementsFromPoint = () => [part("Card: Two")];
    drag(part("Card: One"), [200, 40], [420, 40]);
    document.elementsFromPoint = elementsFromPoint;

    await waitFor(() =>
      expect(now().edges).toMatchObject([
        { fromNode: id(20), toNode: id(21), toEnd: "arrow" },
      ]),
    );
    expect(isOn("Select")).toBe(true);
  });

  it("should zoom by the keys, and make a group", async () => {
    draw([card(20, 0, "One")]);
    (await show()).focus();
    await user.keyboard("{Meta>}0{/Meta}{Meta>}={/Meta}");
    expect(placeOfAll()).toContain("scale(1.25)");
    await user.keyboard("{Meta>}0{/Meta}");
    expect(placeOfAll()).toContain("scale(1)");

    await user.keyboard("{Meta>}a{/Meta}{Meta>}g{/Meta}");

    expect(
      await screen.findByRole("textbox", { name: "Name of the group" }),
    ).toBeDefined();
    await waitFor(() =>
      expect(now().nodes).toMatchObject([{ type: "text" }, { type: "group" }]),
    );
  });
});

describe("what is chosen on a canvas", () => {
  beforeEach(() => draw([card(20, 0, "One"), card(21, 400, "Two")]));
  const chooseBoth = () => {
    press(part("Card: One"));
    press(part("Card: Two"), { shiftKey: true });
  };

  it("should open its own menu, and never that of the page", async () => {
    await show();
    // The menu of the page would shut the other one again, or keep it from being used.
    const watching = new MutationObserver(() => undefined);
    watching.observe(document.body, { childList: true, subtree: true });
    fireEvent.contextMenu(part("Card: Two"));
    const added = watching
      .takeRecords()
      .flatMap(({ addedNodes }) => [...addedNodes])
      .filter((node) => node instanceof HTMLElement);
    watching.disconnect();

    const menus = added.flatMap((node) => [
      ...node.querySelectorAll("[role=menu]"),
    ]);
    expect(menus.map((menu) => menu.getAttribute("aria-label"))).toEqual([
      "Selection",
    ]);
  });

  it("should be joined by a line, from its menu", async () => {
    await show();
    chooseBoth();
    fireEvent.contextMenu(part("Card: Two"));
    await user.click(await screen.findByRole("menuitem", { name: "Connect" }));

    await waitFor(() =>
      expect(now().edges).toMatchObject([
        {
          fromNode: id(20),
          fromSide: "right",
          toNode: id(21),
          toSide: "left",
          toEnd: "arrow",
        },
      ]),
    );
    expect(
      within(board()).getByRole("group", {
        name: "Line from Card: One to Card: Two",
      }),
    ).toBeDefined();
  });

  it("should get a colour, and a group around it with a name", async () => {
    await show();
    chooseBoth();
    await user.click(screen.getByRole("button", { name: "Color" }));
    await user.click(await screen.findByRole("menuitem", { name: "Green" }));
    await waitFor(() =>
      expect(now().nodes.map(({ colour }) => colour)).toEqual([
        "green",
        "green",
      ]),
    );

    await user.click(screen.getByRole("button", { name: "Group" }));
    await user.type(
      await screen.findByRole("textbox", { name: "Name of the group" }),
      "Today{Enter}",
    );

    await waitFor(() =>
      expect(now().nodes.at(-1)).toMatchObject({
        type: "group",
        label: "Today",
        x: -20,
      }),
    );
  });
});

describe("a diagram on a canvas", () => {
  const shape = (last: number, x: number, name: string): CanvasNode => ({
    type: "shape",
    id: id(last),
    x,
    y: 0,
    width: 160,
    height: 80,
    colour: null,
    shape: "class",
    name,
    stereotype: "",
    fields: [],
    methods: [],
  });

  it("should be made of a text, and say what is wrong with one", async () => {
    draw([]);
    await show();
    await user.click(screen.getByRole("button", { name: "Add a shape" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Diagram from text…" }),
    );
    const field = await screen.findByRole("textbox", { name: "Mermaid" });
    await user.click(field);
    await user.paste("flowchart TD\n  a[Basket] --> ");
    await user.click(screen.getByRole("button", { name: "Add diagram" }));
    expect(
      await screen.findByText("Line 2: a line leads to nothing."),
    ).toBeDefined();

    await user.type(field, "b{{Paid?}");
    await user.click(screen.getByRole("button", { name: "Add diagram" }));

    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { type: "shape", shape: "process", name: "Basket" },
        { type: "shape", shape: "decision", name: "Paid?" },
      ]),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(part("Step: Basket")).toBeDefined();
    expect(part("Line from Step: Basket to Decision: Paid?")).toBeDefined();
  });

  it("should be made of a text that is pasted, and be one step to undo", async () => {
    draw([]);
    (await show()).focus();
    clip("paste", "```mermaid\nerDiagram\n  A ||--o{ B : has\n```");
    await waitFor(() => expect(now().nodes).toHaveLength(2));
    expect(now().edges).toMatchObject([{ fromEnd: "one", label: "has" }]);

    await user.keyboard("{Meta>}z{/Meta}");

    await waitFor(() => expect(now().nodes).toEqual([]));
  });

  it("should have a sequence in one card, and a text that only begins as one too", async () => {
    draw([]);
    (await show()).focus();
    clip("paste", "sequenceDiagram\n  Ada->>Bob: Hello");
    expect(
      await screen.findByRole("img", { name: "Sequence of Ada, Bob" }),
    ).toBeDefined();

    board().focus();
    clip("paste", "flowchart of my dreams");
    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { type: "text", text: expect.stringContaining("```mermaid") },
        { type: "text", text: "flowchart of my dreams" },
      ]),
    );
  });

  it("should have a class that is written row by row, and grows with it", async () => {
    draw([]);
    await show();
    await user.click(screen.getByRole("button", { name: "Add a shape" }));
    await user.click(await screen.findByRole("menuitem", { name: "UML" }));
    await user.click(await screen.findByRole("menuitem", { name: "Class" }));
    // The keys are for the board again once the menu is closed.
    await waitFor(() => expect(board()).toBe(document.activeElement));
    await user.keyboard("{Enter}");
    await user.click(
      await screen.findByRole("textbox", { name: "Name of the shape" }),
    );
    await user.paste("Order");
    await user.click(screen.getByRole("textbox", { name: "Attributes" }));
    await user.paste("+id: string\n\n+total: Money");
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { name: "Order", fields: ["+id: string", "+total: Money"] },
      ]),
    );
    expect(now().nodes[0].height).toBeGreaterThan(80);
  });

  it("should say how two classes are related, and how many there are", async () => {
    draw([shape(20, 0, "Order"), shape(21, 400, "Line")]);
    await show();
    press(part("Class: Order"));
    press(part("Class: Line"), { shiftKey: true });
    fireEvent.contextMenu(part("Class: Line"));
    await user.click(await screen.findByRole("menuitem", { name: "Connect" }));
    await waitFor(() => expect(now().edges).toHaveLength(1));
    const line = part("Line from Class: Order to Class: Line");
    fireEvent.contextMenu(line);
    await user.click(await screen.findByRole("menuitem", { name: "Relation" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Composition" }),
    );
    fireEvent.contextMenu(line);
    await user.click(
      await screen.findByRole("menuitem", { name: "Edit label at end" }),
    );
    await user.click(
      await screen.findByRole("textbox", { name: "Label at the end" }),
    );
    await user.paste("1..*");
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(now().edges).toMatchObject([
        { fromEnd: "diamond", toEnd: "none", label: "", toLabel: "1..*" },
      ]),
    );
  });

  it("should be tidied up as one step", async () => {
    draw([shape(20, 0, "Order"), shape(21, 30, "Line")]);
    await show();
    fireEvent.contextMenu(board());
    await user.click(await screen.findByRole("menuitem", { name: "Tidy up" }));

    await waitFor(() =>
      expect(now().nodes[1].x).toBeGreaterThanOrEqual(
        now().nodes[0].x + now().nodes[0].width,
      ),
    );
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(now().nodes[1].x).toBe(30));
  });
});

describe("a page on a canvas", () => {
  const field = () => screen.findByRole("textbox", { name: "Sheet" });

  it("should be made by its key, and written as a document is", async () => {
    draw([]);
    (await show()).focus();
    await user.keyboard("p{Enter}");
    await user.click(await field());
    await user.paste("## Notes\n\n- [ ] Ask Lina");
    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { type: "page", paper: "dark", text: "## Notes\n\n- [ ] Ask Lina" },
      ]),
    );

    await user.keyboard("{Enter}{Enter}/");
    const kinds = await screen.findByRole("listbox", { name: "Add" });
    // What only a text that can be presented has.
    await user.click(
      within(kinds).getByRole("option", { name: "Screen break" }),
    );

    expect(await field()).toBeDefined();
    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { text: expect.stringContaining("<!-- pagebreak -->") as string },
      ]),
    );
  });

  it("should change its paper, and give it to the next page", async () => {
    draw([page(20, 0, "# Raft")]);
    await show();
    press(part("Sheet: Raft"));
    await user.click(screen.getByRole("button", { name: "Paper" }));
    await user.click(screen.getByRole("menuitem", { name: "Light" }));
    await waitFor(() =>
      expect(now().nodes).toMatchObject([{ paper: "light" }]),
    );

    await user.keyboard("p{Enter}");

    await waitFor(() =>
      expect(now().nodes).toMatchObject([
        { paper: "light", text: "# Raft" },
        { paper: "light", text: "" },
      ]),
    );
  });

  it("should fill the screen when it is presented", async () => {
    draw([page(20, 0, "Before\n\n## One leader")]);
    await show();
    press(part("Sheet: Before"));
    await user.click(screen.getByRole("button", { name: "Present" }));

    const shown = await screen.findByRole("dialog", {
      name: "Presenting How it works",
    });
    expect(await within(shown).findByText("Before")).toBeDefined();
    await user.keyboard("{ArrowRight}");
    expect(within(shown).getByText("One leader")).toBeDefined();
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("should draw every hostile text as text", async () => {
    draw(hostileSamples.map(({ text }, at) => page(100 + at, at * 800, text)));
    await show();

    await waitFor(() =>
      hostileSamples.forEach(({ words }, at) =>
        expect(
          board().querySelector(`[data-part="${id(100 + at)}"]`)!.textContent,
        ).toContain(words.split("\n")[0].trim()),
      ),
    );
    expect(
      board().querySelector("a, img, script, iframe, form, meta, style"),
    ).toBeNull();
    expect("hostile" in window).toBe(false);
  });
});

describe("the background of a canvas", () => {
  it("should be without dots when the person wants it, and take them back", async () => {
    draw([card(20, 0, "One")]);
    (await show()).focus();
    await user.click(screen.getByRole("button", { name: "Hide the dots" }));
    await waitFor(() => expect(now().background).toBe("plain"));
    expect(board().style.backgroundImage).toBe("none");

    await user.keyboard("{Meta>}'{/Meta}");
    await waitFor(() => expect(now().background).toBe("dots"));
    expect(board().style.backgroundImage).toBe("");
    await user.keyboard("{Meta>}z{/Meta}");

    await waitFor(() => expect(now().background).toBe("plain"));
  });
});

describe("a canvas that somebody else wrote", () => {
  it("should draw every hostile text as text", async () => {
    draw(hostileSamples.map(({ text }, at) => card(100 + at, at * 300, text)));
    await show();

    await waitFor(() =>
      hostileSamples.forEach(({ words }, at) =>
        expect(
          board().querySelector(`[data-part="${id(100 + at)}"]`)!.textContent,
        ).toContain(words.split("\n")[0].trim()),
      ),
    );
    expect(
      board().querySelector("a, img, script, iframe, form, meta, style"),
    ).toBeNull();
    expect("hostile" in window).toBe(false);
  });

  it("should draw every hostile text on a shape as text", async () => {
    const samples = hostileSamples
      .filter(({ text }) => !text.includes("\n"))
      .slice(0, 30);
    draw(
      samples.map(({ text }, at) => ({
        type: "shape",
        id: id(100 + at),
        x: at * 300,
        y: 0,
        width: 260,
        height: 120,
        colour: null,
        shape: at % 2 === 0 ? "class" : "process",
        name: text,
        stereotype: at % 2 === 0 ? text.slice(0, 80) : "",
        fields: at % 2 === 0 ? [text] : [],
        methods: [],
      })),
    );
    await show();

    await waitFor(() =>
      samples.forEach(({ text }, at) =>
        expect(
          board().querySelector(`[data-part="${id(100 + at)}"]`)!.textContent,
        ).toContain(text),
      ),
    );
    expect(
      board().querySelector("a, img, script, iframe, form, meta, style"),
    ).toBeNull();
    expect("hostile" in window).toBe(false);
  });

  it("should have no accessibility problem that axe can find", async () => {
    draw(
      [
        card(20, 0, "One"),
        card(21, 400, "Two"),
        {
          type: "shape",
          id: id(22),
          x: 800,
          y: 0,
          width: 200,
          height: 120,
          colour: null,
          shape: "class",
          name: "Order",
          stereotype: "entity",
          fields: ["+id: string"],
          methods: ["+place() void"],
        },
        page(24, 1600, "# Raft\n\n- [x] Elect"),
        card(23, 1200, "```mermaid\nsequenceDiagram\n  Ada->>Bob: Hello\n```"),
      ],
      [
        {
          id: id(30),
          fromNode: id(20),
          fromSide: "right",
          fromEnd: "none",
          toNode: id(21),
          toSide: "left",
          toEnd: "arrow",
          colour: null,
          label: "then",
          style: "solid",
          fromLabel: "",
          toLabel: "",
          bends: [],
        },
      ],
    );
    await show();
    press(part("Card: One"));

    const { violations } = await axe.run(document.body, {
      rules: {
        "color-contrast": { enabled: false },
        region: { enabled: false },
      },
    });

    expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
  });
});
