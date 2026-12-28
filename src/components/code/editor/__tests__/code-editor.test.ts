import { afterEach, describe, expect, it, vi } from "vitest";
import { addChord, removeChord, resetAll } from "../../../keymap/keymap";
import { difference } from "../../changes/difference";
import { createCodeEditor } from "../code-editor";
import { indentOf } from "../indent";
import type { CodeEditor } from "../types";

let editor: CodeEditor | undefined;

afterEach(() => {
  editor?.dispose();
  document.body.replaceChildren();
});

function open(text: string, canWrite = true) {
  const onChange = vi.fn();
  editor = createCodeEditor({ name: "a.unknown", text, canWrite, onChange });
  editor.mount(document.body);
  const content = document.querySelector<HTMLElement>(".cm-content")!;
  return { editor, onChange, content };
}

const pasteInto = (target: HTMLElement, data: Record<string, string>) => {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: { getData: (type: string) => data[type] ?? "" },
  });
  target.dispatchEvent(event);
};

describe("the code editor", () => {
  it("should draw code as text, with the signs that nobody sees", () => {
    const { content } = open('<img src=x onerror="a()">\nif (a\u202e) {}');

    expect(content.querySelector("img[onerror]")).toBeNull();
    expect(content.textContent).toContain('<img src=x onerror="a()">');
    expect(content.querySelectorAll(".cm-specialChar")).toHaveLength(1);
  });

  it("should take the plain text of the clipboard alone", () => {
    const { editor, content, onChange } = open("");

    pasteInto(content, { "text/plain": "a\r\nb", "text/html": "<b>no</b>" });

    expect(editor.text().toString()).toBe("a\nb");
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("should say nothing of a text that comes from the file", () => {
    const { editor, onChange } = open("one\ntwo\n");

    editor.replace("one\n2\n");

    expect(editor.text().toString()).toBe("one\n2\n");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("should change nothing in a file that cannot be written, until it can", () => {
    const { editor, content } = open("one", false);
    pasteInto(content, { "text/plain": "x" });
    expect(editor.text().toString()).toBe("one");

    editor.allowWriting(true);
    pasteInto(content, { "text/plain": "x" });

    expect(editor.text().toString()).toBe("xone");
  });

  it("should stay as it is while it is not shown", () => {
    const { editor, content } = open("one");
    pasteInto(content, { "text/plain": "x" });
    const other = document.createElement("div");
    document.body.append(other);

    editor.mount(other);

    expect(other.textContent).toContain("xone");
  });
});

describe("the code editor on both sides of the page", () => {
  const press = (target: Element, key: string) =>
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  function openTwice(text: string) {
    const one = open(text);
    const host = document.createElement("div");
    document.body.append(host);
    const unmount = one.editor.mount(host);
    const second = host.querySelector<HTMLElement>(".cm-content")!;
    return { ...one, second, unmount };
  }

  it("should have the same text, and tell once of what is typed", () => {
    const { editor, onChange, content, second } = openTwice("one");
    pasteInto(second, { "text/plain": "2" });
    pasteInto(content, { "text/plain": "1" });

    expect(content.textContent).toBe(second.textContent);
    expect(editor.text().toString()).toMatch(/^(12|21)one$/);
    expect(onChange).toHaveBeenCalledTimes(2);
    editor.replace("else");
    expect([content.textContent, second.textContent]).toEqual(["else", "else"]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("should undo the same steps in both", () => {
    const { editor, content, second } = openTwice("one");
    pasteInto(content, { "text/plain": "x" });

    press(second, "z");
    expect(editor.text().toString()).toBe("one");
    press(second, "y");
    expect(second.textContent).toBe("xone");
  });

  it("should put a change back from either, as a step of its own", () => {
    const { editor, content, second } = openTwice("one\nmid\n2\n");
    editor.compare("one\nmid\ntwo\n");
    pasteInto(content, { "text/plain": "x" });
    const rollBack = { code: "KeyZ", metaKey: true, altKey: true };
    for (const [key, held] of [
      ["F7", {}],
      ["z", rollBack],
    ] as const)
      second.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          code: key,
          bubbles: true,
          cancelable: true,
          ...held,
        }),
      );
    expect(content.textContent).toBe("xonemidtwo");
    editor.undo();
    expect(second.textContent).toBe("xonemid2");
  });

  it("should show who wrote the lines in both, and tell the one that was pressed", () => {
    const { editor } = open("one");
    const line = { commit: "abc", author: "Ada", date: "", details: "" };
    editor.compare("one");
    editor.blame([line]);
    const host = document.createElement("div");
    document.body.append(host);
    const onCommit = vi.fn();
    const nothing = () => undefined;
    editor.mount(host, () => ({
      onCommit,
      onChange: nothing,
      onMenu: nothing,
      onMoved: nothing,
      onBlame: nothing,
    }));

    const authors = document.querySelectorAll(".cm-blameAuthor");
    expect(authors).toHaveLength(2);
    (authors[0] as HTMLElement).click();
    expect(onCommit).not.toHaveBeenCalled();
    (authors[1] as HTMLElement).click();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("abc");
  });

  it("should be written in neither when the file is locked", () => {
    const { editor, second } = openTwice("one");
    editor.allowWriting(false);
    pasteInto(second, { "text/plain": "x" });
    expect(second.textContent).toBe("one");
  });

  it("should go on with one when the other is closed", () => {
    const { editor, content, second, unmount } = openTwice("one\ntwo");
    second.focus();
    editor.goTo({ line: 2, at: [0, 0] });
    expect(editor.line()).toBe(2);
    unmount();
    expect(editor.line()).toBe(1);
    pasteInto(content, { "text/plain": "x" });
    expect(editor.text().toString()).toBe("xone\ntwo");
  });
});

describe("the changes in the code editor", () => {
  const before = "one\ntwo\nthree\nfour\nfive\n";
  const now = "one\n2\nthree\nfour\nfive\nsix\n";
  const press = (content: HTMLElement, key: string, held: object = {}) =>
    content.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
        bubbles: true,
        cancelable: true,
        ...held,
      }),
    );
  const rollBack = { metaKey: true, altKey: true };

  it("should go from one to the next, and put the one at the cursor back as a step of its own", () => {
    const { editor, content, onChange } = open(now);
    editor.compare(before);
    expect(press(content, "z", rollBack)).toBe(true);
    expect(editor.text().toString()).toBe(now);

    press(content, "F7");
    expect(editor.line()).toBe(2);
    press(content, "F7");
    expect(editor.line()).toBe(6);
    press(content, "F7", { shiftKey: true });
    expect(editor.line()).toBe(2);
    press(content, "z", rollBack);

    expect(editor.text().toString()).toBe(now.replace("2", "two"));
    expect(onChange).toHaveBeenCalledOnce();
    editor.undo();
    expect(editor.text().toString()).toBe(now);
    editor.redo();
    expect(editor.text().toString()).toBe(now.replace("2", "two"));
  });

  it("should put nothing back in a file that cannot be written, or without a text from before", () => {
    const { editor, content } = open(now, false);
    editor.compare(before);
    press(content, "F7");
    press(content, "z", rollBack);
    expect(editor.text().toString()).toBe(now);

    editor.allowWriting(true);
    editor.compare();
    press(content, "z", rollBack);
    expect(editor.text().toString()).toBe(now);
  });

  it("should put everything back after any steps that made it", () => {
    const { editor, content } = open(before);
    editor.compare(before);
    const steps = ["", "\n", "one\n\ntwo\nfive\n", `\n${now}`, "a\n\n\nb", now];
    for (const text of steps) {
      editor.replace(text);
      pasteInto(content, { "text/plain": "x\n" });
      press(content, "a", { ctrlKey: true, metaKey: false });
      press(content, "a", { metaKey: true });
      press(content, "z", rollBack);
      expect(editor.text().toString(), JSON.stringify(text)).toBe(before);
    }
  });

  it("should say who wrote each line but those that were changed since", () => {
    const { editor } = open(now);
    editor.compare(before);
    const line = (author: string) => ({
      commit: author,
      author,
      date: "1 Dec 2026",
      details: "<b>Why</b>",
    });
    const [ada, bob] = [line("Ada"), line("<i>Bob</i>")];

    editor.blame([ada, ada, bob, bob, ada]);

    const names = () =>
      [...document.querySelectorAll(".cm-blameAuthor")].map(
        ({ textContent }) => textContent,
      );
    expect(names()).toEqual(["Ada", "<i>Bob</i>", "<i>Bob</i>", "Ada"]);
    editor.replace(now.replace("four\n", ""));
    expect(names()).toEqual(["Ada", "<i>Bob</i>", "Ada"]);
    editor.blame();
    expect(names()).toEqual([]);
  });
});

describe("the difference of two texts", () => {
  it.each([
    ["abc", "abc"],
    ["", "abc"],
    ["abc", ""],
    ["abc", "abXc"],
    ["aaa", "aa"],
    ["aa", "aaa"],
    ["one\ntwo\nthree", "one\n2\nthree"],
  ])("should lead from %j to %j", (from, to) => {
    const change = difference(from, to);

    const changed = change
      ? from.slice(0, change.from) + change.insert + from.slice(change.to)
      : from;
    expect(changed).toBe(to);
  });
});

describe("the marks of changes", () => {
  const marks = () =>
    [...document.querySelectorAll<HTMLElement>(".cm-change")].map(
      (mark) => mark.dataset.change,
    );

  it("should say of each line what was done to it, and follow what is typed", () => {
    const { editor, content } = open("one\n2\nthree\nnew\nfour\nsix\n");
    expect(marks()).toEqual([]);

    editor.compare("one\ntwo\nthree\nfour\nfive\nsix\n");
    expect(marks()).toEqual(["modified", "added", "removed"]);
    pasteInto(content, { "text/plain": "x" });
    expect(marks()).toEqual(["modified", "modified", "added", "removed"]);
    editor.compare();
    expect(marks()).toEqual([]);
  });
});

describe("the indent of a text", () => {
  it.each([
    ["two blanks", "a {\n  b {\n    c\n  }\n}\n", "  "],
    ["four blanks", "a {\n    b {\n        c\n    }\n}\n", "    "],
    ["a tab", "a {\n\tb {\n\t\tc\n\t}\n}\n", "\t"],
    ["four blanks when nothing tells", "a\nb\n", "    "],
  ])("should be %s", (_, text, unit) => {
    expect(indentOf(text)).toBe(unit);
  });
});

describe("the keys of code", () => {
  const press = (target: Element, init: KeyboardEventInit) =>
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  const D = { key: "d", code: "KeyD", metaKey: true };

  it("should be those of IntelliJ", () => {
    const { editor, content } = open("one\ntwo\nthree");
    editor.goTo({ line: 2, at: [0, 0] });
    press(content, D);
    expect(`${editor.text()}`).toBe("one\ntwo\ntwo\nthree");
    press(content, { key: "ArrowUp", altKey: true, shiftKey: true });
    press(content, { key: "Backspace", metaKey: true });
    expect(`${editor.text()}`).toBe("one\ntwo\nthree");
    editor.goTo({ line: 1, at: [0, 3] });
    press(content, D);
    expect(`${editor.text()}`).toBe("oneone\ntwo\nthree");
  });

  it("should follow the person, without the ones of before", () => {
    addChord("duplicateLine", "⌘J");
    removeChord("duplicateLine", "⌘D");
    const { editor, content } = open("one");
    press(content, D);
    expect(`${editor.text()}`).toBe("one");
    press(content, { key: "j", metaKey: true });
    expect(`${editor.text()}`).toBe("one\none");
    resetAll();
  });

  it("should change nothing in a file that is only read", () => {
    const { editor, content } = open("one", false);
    editor.goTo({ line: 1, at: [0, 3] });
    press(content, D);
    press(content, { key: "Backspace", metaKey: true });
    expect(`${editor.text()}`).toBe("one");
  });
});
