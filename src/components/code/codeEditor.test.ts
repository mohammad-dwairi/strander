import { afterEach, describe, expect, it, vi } from "vitest";
import { addChord, removeChord, resetAll } from "../keymap/keymap";
import { type CodeEditor, createCodeEditor, indentOf } from "./codeEditor";
import { difference } from "./difference";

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
