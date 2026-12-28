import { EditorState } from "prosemirror-state";
import { describe, expect, it } from "vitest";
import { readSyntax } from "../../../markdown/tree/tree";
import { open } from "../../text/read";
import { createWriter } from "../../text/write";
import { changeTo, originsIn } from "../elsewhere";

const texts = [
  "",
  "a",
  "a\n\na\n\n\na",
  "a\n\nb",
  "# a\n\n* b\n* c\n    * d\n\n> e",
  "# a\n\n- b\n- c\n\n> e\n> f",
  "1. a\n\n   b\n2. c",
  "- [ ] a\n- [x] b",
  "- [x] a\n\n---\n\n- b",
  "a __b__ _c_ `d`",
  "a **b** *c* `d`",
  "```ts\na\n```\n\n| a |\n| - |\n| b |",
  "```ts\nab\n```\n\n| a |\n| - |",
  "aaaa",
  "aaa",
];

const read = (text: string) =>
  open(text, readSyntax(text), { keepsLines: false, hasLive: false });

describe("a text from elsewhere", () => {
  it.each(texts.flatMap((from) => texts.map((to) => [from, to])))(
    "should come in the place of another, sign for sign: %j, %j",
    (from, to) => {
      const next = read(to);
      const state = EditorState.create({ doc: read(from).doc });

      const { doc } = state.apply(changeTo(state, next.doc));

      expect(doc.eq(next.doc)).toBe(true);
      expect(createWriter(originsIn(doc, next))(doc)).toBe(
        createWriter(next.origins)(next.doc),
      );
    },
  );
});
