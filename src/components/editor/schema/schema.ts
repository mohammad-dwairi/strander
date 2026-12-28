import { type Attrs, type Node, Schema } from "prosemirror-model";

/**
 * What a text is made of while it is written: the parts of Markdown that Strander draws, and nothing about how one looks.
 * A part of Markdown that has no place here is a `source` block, or words with the mark `literal`, and keeps the text it
 * was written in.
 */
export const schema = new Schema({
  nodes: {
    doc: { content: "(block | box)+" },
    paragraph: {
      content: "inline*",
      group: "block",
      parseDOM: [{ tag: "p" }],
      toDOM: () => ["p", 0],
    },
    heading: {
      attrs: { level: { default: 2 } },
      content: "inline*",
      group: "block",
      defining: true,
      toDOM: () => ["h2", 0],
    },
    blockquote: {
      content: "block+",
      group: "block",
      defining: true,
      toDOM: () => ["blockquote", 0],
    },
    bullet_list: {
      attrs: { isLoose: { default: false } },
      content: "list_item+",
      group: "block",
      toDOM: () => ["ul", 0],
    },
    ordered_list: {
      attrs: { isLoose: { default: false }, start: { default: 1 } },
      content: "list_item+",
      group: "block",
      toDOM: ({ attrs }) => ["ol", { start: attrs.start as number }, 0],
    },
    list_item: {
      /** Whether a task is done, or nothing for an item that is no task. */
      attrs: { isDone: { default: null } },
      content: "block+",
      defining: true,
      toDOM: ({ attrs }) =>
        attrs.isDone === null
          ? ["li", 0]
          : [
              "li",
              { "data-task": attrs.isDone ? "done" : "open" },
              [
                "span",
                {
                  role: "checkbox",
                  "aria-checked": String(attrs.isDone),
                  "aria-label": "Done",
                  contenteditable: "false",
                },
              ],
              ["div", 0],
            ],
    },
    code_block: {
      attrs: { language: { default: null }, meta: { default: null } },
      content: "text*",
      marks: "",
      group: "block",
      code: true,
      defining: true,
      toDOM: () => ["pre", ["code", { spellcheck: "false" }, 0]],
    },
    /** Markdown that is kept as it was written, such as a footnote. */
    source: {
      /** Whether it is drawn while nobody writes in it. What draws nothing, such as an address for links, is not. */
      attrs: { isDrawn: { default: false } },
      content: "text*",
      marks: "",
      group: "block",
      code: true,
      defining: true,
      isolating: true,
      toDOM: () => ["pre", { spellcheck: "false" }, 0],
    },
    /** Its first row has the names of the columns. */
    table: {
      /** What it is shown as, such as a chart, or null for a table. */
      attrs: { look: { default: null } },
      content: "table_row+",
      group: "block",
      isolating: true,
      toDOM: () => ["table", ["tbody", 0]],
    },
    table_row: {
      content: "table_cell+",
      selectable: false,
      toDOM: () => ["tr", 0],
    },
    table_cell: {
      attrs: { isHead: { default: false }, align: { default: null } },
      content: "text*",
      isolating: true,
      selectable: false,
      toDOM: ({ attrs }) => [
        attrs.isHead ? "th" : "td",
        attrs.align ? { "data-align": attrs.align as string } : {},
        0,
      ],
    },
    rule: { group: "block", toDOM: () => ["hr"] },
    /** Where a new screen starts when the text is presented. */
    screen_break: {
      group: "block",
      toDOM: () => [
        "div",
        {
          role: "separator",
          "aria-label": "Screen break",
          "data-screen-break": "",
        },
      ],
    },
    /** A link that stands alone in its paragraph, and is drawn as what it leads to. */
    live: {
      attrs: { href: {}, words: { default: "" }, title: { default: null } },
      group: "block",
      atom: true,
      toDOM: () => ["div"],
    },
    /** A note, whose title stands in its first line. It is in no other block, and neither is an answer. */
    note: {
      attrs: { kind: { default: "note" }, fold: { default: "" } },
      content: "note_title block+",
      group: "box",
      defining: true,
      toDOM: () => ["aside", 0],
    },
    note_title: {
      content: "text*",
      defining: true,
      selectable: false,
      toDOM: () => ["div", { "data-title": "" }, 0],
    },
    /** The answer to a question. What of it is large, and what are its facts, is told by its words: see `looks.ts`. */
    answer: {
      content: "question block+",
      group: "box",
      defining: true,
      toDOM: () => ["section", { "aria-label": "Answer" }, 0],
    },
    question: {
      content: "inline*",
      // It is bold as a whole.
      marks: "link emphasis strike code literal",
      defining: true,
      selectable: false,
      toDOM: () => ["div", { "data-title": "" }, 0],
    },
    /** Steps that are read one after another, each with a title and what is shown there. It is in no other block. */
    walkthrough: {
      content: "step+",
      group: "box",
      defining: true,
      toDOM: () => ["ol", { "data-steps": "", "aria-label": "Walkthrough" }, 0],
    },
    step: {
      content: "step_title block*",
      defining: true,
      toDOM: () => ["li", 0],
    },
    step_title: {
      content: "inline*",
      // It is bold as a whole.
      marks: "link emphasis strike code literal",
      defining: true,
      selectable: false,
      toDOM: () => ["div", { "data-title": "" }, 0],
    },
    text: { group: "inline" },
    line_end: {
      /** A line that ends without a sign for it. Other places draw it as a space. */
      attrs: { isSoft: { default: false } },
      inline: true,
      group: "inline",
      selectable: false,
      leafText: () => "\n",
      parseDOM: [{ tag: "br" }],
      toDOM: () => ["br"],
    },
  },
  marks: {
    link: {
      attrs: { href: {}, title: { default: null } },
      inclusive: false,
      // Never an element that leads somewhere.
      toDOM: () => ["span", 0],
    },
    strong: {
      parseDOM: [{ tag: "strong" }, { tag: "b" }],
      toDOM: () => ["strong", 0],
    },
    emphasis: {
      parseDOM: [{ tag: "em" }, { tag: "i" }],
      toDOM: () => ["em", 0],
    },
    strike: {
      parseDOM: [{ tag: "del" }, { tag: "s" }, { tag: "strike" }],
      toDOM: () => ["del", 0],
    },
    code: {
      parseDOM: [{ tag: "code" }],
      toDOM: () => ["code", { spellcheck: "false" }, 0],
    },
    /** Words that are Markdown of their own, such as an image, and stay as they were written. */
    literal: { inclusive: false, toDOM: () => ["span", 0] },
  },
});

export const { nodes, marks } = schema;

/** Whether it is a note or an answer. */
export const isBox = (node?: Node | null) =>
  node?.type === nodes.note || node?.type === nodes.answer;

export const isList = (node?: { type: { name: string } } | null) =>
  node?.type.name === "bullet_list" || node?.type.name === "ordered_list";

/** What has units in it that are moved by themselves: a list, and a walkthrough. */
export const isHolder = (node?: Node | null) =>
  isList(node) || node?.type === nodes.walkthrough;

export const taskAttrs = (isDone: unknown): Attrs => ({ isDone });
