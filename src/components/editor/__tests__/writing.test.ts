import { EditorState, TextSelection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { afterEach, describe, expect, it } from "vitest";
import { readSyntax } from "../../markdown/tree/tree";
import { putLink } from "../commands/live-parts";
import { moveTo } from "../commands/move-block";
import { turnInto } from "../commands/turn-into";
import type { Level } from "../kinds/kinds";
import { clipboardText } from "../plugins/clipboard";
import { pluginsFor, writeBelow } from "../plugins/plugins";
import { gapsFor, unitAt } from "../schema/blocks";
import { toNumbers } from "../steps/steps";
import { chooseColumn } from "../table/choice";
import {
  addColumn,
  addRow,
  moveColumn,
  removeColumn,
  removeRow,
} from "../table/rows-and-columns";
import { open } from "../text/read";
import { createWriter } from "../text/write";

let view: EditorView;

let write: ReturnType<typeof createWriter>;

/** Opens a text with the cursor where "^" stands in it, or at its end. */
function start(
  marked: string,
  { level = 2 as Level, keepsLines = false, hasScreens = false } = {},
) {
  const text = marked.replace("^", "");
  const opened = open(text, readSyntax(text), { keepsLines, hasLive: true });
  write = createWriter(opened.origins);
  view = new EditorView(
    document.body.appendChild(document.createElement("div")),
    {
      state: EditorState.create({
        doc: opened.doc,
        plugins: pluginsFor({
          level,
          hasScreens,
          placeholder: "",
          keepsLines,
          hasLive: true,
        }),
      }),
    },
  );
  const before = marked.split("^")[0];
  // The word before the cursor finds the place, whatever signs stand in front of it.
  const word = /[\p{L}\d]*$/u.exec(before)![0];
  let at = view.state.doc.content.size - 1;
  if (marked.includes("^"))
    view.state.doc.descendants((node, place) => {
      const found = node.text?.indexOf(word) ?? -1;
      if (word && found >= 0) at = place + found + word.length;
    });
  view.dispatch(
    view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at))),
  );
}

/** Presses keys as a person does: signs one by one, and keys by their names between braces. */
function type(keys: string) {
  for (const [, name, sign] of keys.matchAll(/\{(.+?)\}|([^])/g)) {
    if (sign) {
      const { from, to } = view.state.selection;
      const insert = () => view.state.tr.insertText(sign, from, to);
      if (
        !view.someProp("handleTextInput", (f) =>
          f(view, from, to, sign, insert),
        )
      )
        view.dispatch(insert());
      continue;
    }
    const parts = name.split("-");
    const event = new KeyboardEvent("keydown", {
      key: parts.at(-1),
      ctrlKey: parts.includes("Mod"),
      altKey: parts.includes("Alt"),
      shiftKey: parts.includes("Shift"),
    });
    view.someProp("handleKeyDown", (f) => f(view, event));
  }
}

const now = () => write(view.state.doc);

/** Selects words as a person does with the pointer. */
function select(words: string) {
  view.state.doc.descendants((node, at) => {
    const from = node.text?.indexOf(words) ?? -1;
    if (from < 0) return;
    const { doc, tr } = view.state;
    view.dispatch(
      tr.setSelection(
        TextSelection.create(doc, at + from, at + from + words.length),
      ),
    );
  });
}

/** Pastes as a person does, and says whether Strander took it. */
const paste = (data: Record<string, string>) => {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: { getData: (type: string) => data[type] ?? "" },
  });
  view.dom.dispatchEvent(event);
  return event.defaultPrevented;
};

afterEach(() => {
  view.destroy();
  document.body.replaceChildren();
});

describe("signs that are typed", () => {
  it.each([
    ["a heading", "## Goal", "## Goal"],
    [
      "a list, which an empty item ends",
      "- a{Enter}b{Enter}{Enter}c",
      "- a\n- b\n\nc",
    ],
    [
      "a list in a list",
      "1. a{Enter}{Tab}b{Enter}{Shift-Tab}c",
      "1. a\n   1. b\n2. c",
    ],
    ["tasks", "[] a{Enter}b", "- [ ] a\n- [ ] b"],
    ["a task that is done", "[x] a", "- [x] a"],
    ["a quote", "> a{Enter}{Enter}b", "> a\n\nb"],
    [
      "code with its language",
      "```rust{Enter}a{Enter}**b**{Enter}{Enter}c",
      "```rust\na\n**b**\n```\n\nc",
    ],
    ["a line across the page", "a{Enter}---{Enter}b", "a\n\n---\n\nb"],
    ["the dash that macOS makes of two", "—-{Enter}b", "---\n\nb"],
    ["words with marks", "**a** *b* ~~c~~ `d_` e", "**a** *b* ~~c~~ `d_` e"],
    [
      "a link",
      "[a](https://raft.github.io) b",
      "[a](https://raft.github.io) b",
    ],
    [
      "a note",
      "[!note] a{Enter}b{Enter}{Enter}c",
      "> [!NOTE]\n> a\n>\n> b\n\nc",
    ],
    [
      "a note as GitHub has it, in a quote",
      "> [!WARNING] a",
      "> [!WARNING]\n> a",
    ],
    ["a folded note with its title", "[!tip]- a{Enter}b", "> [!TIP]- a\n> b"],
    ["another line in a paragraph", "a{Shift-Enter}b", "a\\\nb"],
  ])("should become %s", (_, keys, text) => {
    start("");
    type(keys);
    expect(now()).toBe(text);
    view.destroy();
    // It reads the same once it is opened again.
    start(text);
    expect(now()).toBe(text);
  });

  it("should stay signs where they stand for nothing", () => {
    start("");
    type("2 * 3 * 4, a_b_c and [a](javascript:alert)");
    expect(view.state.doc.textContent).toBe(
      "2 * 3 * 4, a_b_c and [a](javascript:alert)",
    );
  });

  it("should be there again after Backspace", () => {
    start("");
    type("- {Backspace}");
    expect(view.state.doc.textContent).toBe("- ");
  });

  it("should make no heading that is larger than its section", () => {
    start("", { level: 3 });
    type("# a");
    expect(now()).toBe("### a");
  });
});

describe("the menu of kinds", () => {
  it("should put in what is chosen by its name", () => {
    start("a");
    type("{Enter}/bul{Enter}b");
    expect(now()).toBe("a\n\n- b");
  });

  it("should turn the line into it, and keep its words", () => {
    start("a");
    type(" /head{ArrowDown}{Enter}");
    expect(now()).toBe("### a");
  });

  it("should leave the sign after Escape, and within a word", () => {
    start("a");
    type(" /{Escape}{Enter}and/or{Enter}b");
    expect(now()).toBe("a /\n\nand/or\n\nb");
  });
});

describe("keys", () => {
  it.each([
    ["{Mod-b}", "a **b** c"],
    ["{Mod-i}", "a *b* c"],
    ["{Mod-e}", "a `b` c"],
    ["{Mod-b}{Mod-b}", "a b c"],
  ])("should mark the words that are selected with %s", (keys, text) => {
    start("a b c");
    select("b");
    type(keys);
    expect(now()).toBe(text);
  });

  it("should move a block over its neighbour, and take it back", () => {
    start("a\n\nb^\n\nc");
    type("{Mod-Alt-ArrowUp}");
    expect(now()).toBe("b\n\na\n\nc");
    type("!{Mod-Alt-ArrowDown}{Mod-Alt-ArrowDown}{Mod-Alt-ArrowDown}");
    expect(now()).toBe("a\n\nc\n\nb!");
    type("{Mod-z}{Mod-z}{Mod-z}{Mod-z}");
    expect(now()).toBe("a\n\nb\n\nc");
  });

  it("should duplicate a block", () => {
    start("- a\n- b^");
    type("{Mod-d}");
    expect(now()).toBe("- a\n- b\n- b");
  });

  it("should tick the task that the cursor is in", () => {
    start("- [ ] a\n- [ ] b^");
    type("{Mod-Enter}");
    expect(now()).toBe("- [ ] a\n- [x] b");
  });

  it("should take nothing away by typing over a selected block", () => {
    start("a\n\nb^");
    type("{Escape}x");
    expect(now()).toBe("a\n\nb");
    type("{Enter}x");
    expect(now()).toBe("a\n\nbx");
    type("{Escape}{Backspace}");
    expect(now()).toBe("a");
  });

  it("should go from a selected block to the next, and into it", () => {
    start("a\n\n- b\n  - c\n\nd^");
    type("{Escape}{ArrowUp}{ArrowUp}{Enter}x");
    expect(now()).toBe("a\n\n- bx\n  - c\n\nd");
    type("{Escape}{ArrowUp}{ArrowUp}{ArrowUp}{Enter}y");
    expect(now()).toContain("ay\n");
  });

  it("should make text of a heading, and of an item, at their start", () => {
    start("## ^");
    type("{Backspace}a");
    expect(now()).toBe("a");
  });

  it("should part a line from the lines after it with Return", () => {
    start("a^\nb", { keepsLines: true });
    type("{Enter}- c");
    expect(now()).toBe("a\n\n- c\n\nb");
  });

  it("should leave a table below its last row", () => {
    start("| a |\n| - |\n| 1 |");
    type("{ArrowDown}b");
    expect(now()).toBe("| a |\n| - |\n| 1 |\n\nb");
  });
});

describe("a block that is dragged", () => {
  const text = "a\n\n- b\n- c\n  - d\n\ne\n\n| t |\n| - |";
  const drag = (words: string, place: (gaps: number) => number) => {
    start(text);
    select(words);
    const { state } = view;
    const unit = unitAt(state.selection.$from)!;
    const gaps = gapsFor(state.doc, unit);
    view.dispatch(moveTo(state, unit, gaps[place(gaps.length)].at));
    return now();
  };

  it("should land at each end of the text", () => {
    expect(drag("e", () => 0)).toBe(
      "e\n\na\n\n- b\n- c\n  - d\n\n| t |\n| - |",
    );
    expect(drag("a", (gaps) => gaps - 1)).toBe(
      "- b\n- c\n  - d\n\ne\n\n| t |\n| - |\n\na",
    );
  });

  it("should take the list with it when an item leaves its own", () => {
    expect(drag("d", () => 0)).toBe(
      "- d\n\na\n\n- b\n- c\n\ne\n\n| t |\n| - |",
    );
    expect(drag("c", () => 1)).toBe(
      "a\n\n- c\n  - d\n- b\n\ne\n\n| t |\n| - |",
    );
  });

  it("should lose nothing, wherever it lands", () => {
    const signs = (text: string) =>
      [...text.replace(/\W/g, "")].sort().join("");
    for (const words of ["a", "b", "c", "d", "e"])
      for (let place = 0; place < 9; place += 1) {
        const moved = drag(words, (gaps) => Math.min(place, gaps - 1));
        expect(signs(moved), `${words} to ${place}: ${moved}`).toBe(
          signs(text),
        );
        view.destroy();
      }
  });
});

describe("the clipboard", () => {
  it("should be read as Markdown, and never as HTML", () => {
    start("a^");
    const isTaken = paste({
      "text/plain": " **b**\r\n\r\n- c\u0007",
      "text/html": "<img src=x onerror=hostile()><h1>html</h1>",
    });
    expect(isTaken).toBe(true);
    expect(now()).toBe("a **b**\n\n- c");
  });

  it("should keep a link in the sentence that it is pasted into, and show it on a line of its own", () => {
    const link =
      "[the test](strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f)";
    start("One two^ three.");
    paste({ "text/plain": `${link}\n` });
    expect(now()).toBe(`One two${link} three.`);

    start("One two^");
    paste({ "text/plain": ` ${link}` });
    expect(now()).toBe(`One two ${link}`);

    start("- One^");
    paste({ "text/plain": link });
    expect(now()).toBe(`- One${link}`);

    start("");
    paste({ "text/plain": link });
    expect(view.state.doc.firstChild!.type.name).toBe("live");
    expect(now()).toBe(link);
  });

  it("should keep its signs in code", () => {
    start("```\na^\n```");
    paste({ "text/plain": "**b**\n- c" });
    expect(now()).toBe("```\na**b**\n- c\n```");
  });

  it("should get Markdown, or words alone from within a line", () => {
    const all = "## a\n\n- [x] **b**\n- [ ] c";
    start(all);
    const { doc } = view.state;
    expect(clipboardText(doc.slice(0, doc.content.size))).toBe(all);
    select("b");
    expect(clipboardText(view.state.selection.content())).toBe("b");
  });
});

describe("a table", () => {
  const table = "| a | b |\n| - | - |\n| c | d |";

  it.each([
    ["Tab goes on", "a^", "{Tab}x", "| a | bx |\n| - | - |\n| c | d |"],
    ["and back", "c^", "{Shift-Tab}x", "| a | bx |\n| - | - |\n| c | d |"],
    ["and adds a row at the end", "d^", "{Tab}x", `${table}\n| x | |`],
    ["Return goes down", "b^", "{Enter}x", "| a | b |\n| - | - |\n| c | dx |"],
    ["and adds a row there", "d^", "{Enter}x", `${table}\n| | x |`],
    [
      "and leaves it from an empty one",
      "d^",
      "{Enter}{Enter}x",
      `${table}\n\nx`,
    ],
  ])("should be written in with the keys: %s", (_, at, keys, text) => {
    start(table.replace(at[0], at));
    type(keys);
    expect(now()).toBe(text);
  });

  it.each([
    ["row", "c^", addRow(0), "| a | b |\n| - | - |\n| | |\n| c | d |"],
    ["column", "c^", addColumn(1), "| a | | b |\n| - | - | - |\n| c | | d |"],
    [
      "no row above the names",
      "a^",
      addRow(0),
      "| a | b |\n| - | - |\n| | |\n| c | d |",
    ],
    ["less a row", "c^", removeRow, "| a | b |\n| - | - |"],
    ["less a column", "c^", removeColumn, "| b |\n| - |\n| d |"],
    ["moved", "c^", moveColumn(1), "| b | a |\n| - | - |\n| d | c |"],
    ["chosen", "d^", chooseColumn, "| a | **b** |\n| - | - |\n| c | d |"],
  ])("should be changed: %s", (_, at, command, text) => {
    start(table.replace(at[0], at));
    command(view.state, view.dispatch);
    expect(now()).toBe(text);
  });

  it("should have one chosen option at most, and take the choice back", () => {
    start("| | **a^** | b *c* |\n| - | - | - |");
    chooseColumn(view.state, view.dispatch);
    expect(now()).toBe("| | a | b *c* |\n| - | - | - |");
    type("{Tab}");
    chooseColumn(view.state, view.dispatch);
    type("{Shift-Tab}");
    chooseColumn(view.state, view.dispatch);
    expect(now()).toBe("| | **a** | b *c* |\n| - | - | - |");
  });

  it("should keep its cells when what is in several is deleted or typed over", () => {
    const all = (keys: string) => {
      start(table);
      const { doc, tr } = view.state;
      const ends = [1, doc.firstChild!.nodeSize - 1] as const;
      const [from, to] = ends.map(
        (at, end) => TextSelection.near(doc.resolve(at), end ? -1 : 1).from,
      );
      view.dispatch(tr.setSelection(TextSelection.create(doc, from, to)));
      type(keys);
      return now();
    };
    const empty = "| | |\n| - | - |\n| | |";
    expect(all("{Backspace}")).toBe(empty);
    view.destroy();
    expect(all("{Delete}")).toBe(empty);
    view.destroy();
    expect(all("x")).toBe("| x | |\n| - | - |\n| | |");
  });

  it("should take the cells of a spreadsheet, and words as one line", () => {
    start(table.replace("d", "d^"));
    paste({ "text/plain": "1\t2\n3\t4\n" });
    expect(now()).toBe(
      "| a | b | |\n| - | - | - |\n| c | 1 | 2 |\n| | 3 | 4 |",
    );
    view.destroy();

    start(table.replace("d", "d^"));
    paste({ "text/plain": "1\n\n- 2" });
    expect(now()).toBe("| a | b |\n| - | - |\n| c | d1 - 2 |");
    view.destroy();

    start("");
    paste({ "text/plain": "a\tb\nc\td" });
    expect(now()).toBe(table);
    view.destroy();

    // Code is no table.
    start("");
    paste({ "text/plain": "\ta\n\tb" });
    expect(view.state.doc.firstChild!.type.name).not.toBe("table");
  });

  it("should give its cells to a spreadsheet", () => {
    start(table);
    const { doc } = view.state;
    expect(clipboardText(doc.slice(2, doc.firstChild!.nodeSize - 2))).toBe(
      "a\tb\nc\td",
    );
  });

  it("should be made with /, and as a chart of numbers that are there", () => {
    start("one^");
    type("{Enter}/chart{Enter}");
    expect(now()).toBe(
      "one\n\n<!-- chart: bars -->\n| Name | Number |\n| - | - |\n| First | 3 |\n| Second | 5 |\n| Third | 4 |",
    );
    view.dispatch(view.state.tr.setNodeAttribute(5, "look", "comparison"));
    expect(now()).toContain("one\n\n<!-- comparison -->\n| Name |");
  });
});

describe("a walkthrough", () => {
  const sign = "<!-- walkthrough -->\n";

  it("should be written from step to step with Return alone", () => {
    start("");
    type("/walk{Enter}Ask{Enter}The shop asks.{Enter}Twice.{Enter}{Enter}");
    type("Answer{Enter}{Enter}{Enter}{Enter}The end.");
    expect(now()).toBe(
      `${sign}1. **Ask**\n\n   The shop asks.\n\n   Twice.\n\n2. **Answer**\n\nThe end.`,
    );
  });

  it("should be made of a line and of a list, and be a list again", () => {
    start("one^");
    turnInto.walkthrough(view.state, view.dispatch);
    type("!");
    expect(now()).toBe(`${sign}1. **one!**`);
    view.destroy();

    start("- one^\n- **two**\n  - three");
    turnInto.walkthrough(view.state, view.dispatch);
    type("!");
    expect(now()).toBe(`${sign}1. **one!**\n\n2. **two**\n\n   - three`);
    toNumbers(2)(view.state, view.dispatch);
    expect(now()).toBe("1. one!\n\n2. two\n   - three");
    view.destroy();

    start("- [ ] one^");
    expect(turnInto.walkthrough(view.state)).toBe(false);
  });

  it("should lose no word to Backspace at the start of a title", () => {
    const at = (word: string) => {
      view.state.doc.descendants((node, place) => {
        if (node.isText && node.text === word)
          view.dispatch(
            view.state.tr.setSelection(
              TextSelection.create(view.state.doc, place),
            ),
          );
      });
    };
    start(`${sign}1. **one**\n\n   a\n2. **two**\n\n   b`);
    at("two");
    type("{Backspace}");
    expect(now()).toBe(`${sign}1. **one**\n\n   a\n\n   two\n\n   b`);
    at("one");
    type("{Backspace}");
    expect(now()).toBe("one\n\na\n\ntwo\n\nb");
    view.destroy();

    start(`${sign}1. **one**\n2. **two**`);
    at("one");
    type("{Backspace}x");
    expect(now()).toBe(`xone\n\n${sign}1. **two**`);
    view.destroy();

    // One without words goes away.
    start(`${sign}1. **one**\n2.\n3. **two**`);
    at("two");
    type("{ArrowLeft}");
    const { doc, tr } = view.state;
    const second = 1 + doc.firstChild!.firstChild!.nodeSize;
    view.dispatch(tr.setSelection(TextSelection.create(doc, second + 2)));
    type("{Backspace}!");
    expect(now()).toBe(`${sign}1. **one!**\n\n2. **two**`);
  });

  it("should show what an empty line of a step gets a link to, and take one that is pasted", () => {
    const href = "strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
    start(`${sign}1. **one**`);
    type("{Enter}");
    putLink({ href, words: "Plan" })(view.state, view.dispatch);
    type("after");
    expect(now()).toBe(`${sign}1. **one**\n\n   [Plan](${href})\n\n   after`);
    type("{Enter}");
    paste({ "text/plain": `[Other](${href})` });
    const step = view.state.doc.firstChild!.firstChild!;
    expect(step.children.map(({ type }) => type.name)).toEqual([
      "step_title",
      "live",
      "paragraph",
      "live",
    ]);
  });

  it("should have steps that are moved and copied, and dropped only where a step can be", () => {
    start(`${sign}1. **one**\n2. **two^**\n\n   b\n\ntext\n\n- item`);
    type("{Alt-Shift-ArrowUp}");
    const { doc } = view.state;
    const unit = unitAt(doc.resolve(4))!;
    expect(unit.node.type.name).toBe("step");
    const targets = gapsFor(doc, unit).map(
      ({ at }) => doc.resolve(at).parent.type.name,
    );
    expect(new Set(targets)).toEqual(new Set(["walkthrough", "doc"]));
    const item = unitAt(doc.resolve(doc.content.size - 3))!;
    expect(
      gapsFor(doc, item).map(({ at }) => doc.resolve(at).parent.type.name),
    ).not.toContain("walkthrough");
    const end = doc.content.size - doc.lastChild!.nodeSize;
    view.dispatch(moveTo(view.state, unit, end));
    expect(view.state.doc.child(2).type.name).toBe("walkthrough");
    expect(clipboardText(view.state.doc.slice(1, 5))).toContain(sign);
  });

  it("should stay a list of its own beside another one", () => {
    start(`${sign}1. **one**`);
    writeBelow(view);
    type("1. two");
    expect(now()).toBe(`${sign}1. **one**\n\n1) two`);
  });
});

describe("a screen break", () => {
  it("should be put in with / where a text can be presented, and nowhere else", () => {
    start("one^", { hasScreens: true });
    type("{Enter}/screen{Enter}two");
    expect(now()).toBe("one\n\n<!-- pagebreak -->\n\ntwo");
    view.destroy();

    start("one^");
    type("{Enter}/screen{Enter}two");
    expect(now()).toBe("one\n\n/screen\n\ntwo");
  });
});
