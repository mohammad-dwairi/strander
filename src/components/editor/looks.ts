import type { Node } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import {
  factIn,
  type NoteKind,
  noteKinds,
  UNANSWERED,
  verdictIn,
} from "../markdown/boxes";
import styles from "./Editor.module.css";
import { answerIn } from "../markdown/tableLooks";
import { nodes } from "./schema";
import { chosenIn } from "./table";

const isEmptyLine = (node?: Node | null) =>
  node?.type === nodes.paragraph && node.content.size === 0;

/** What a line of the facts of an answer says, as `factsIn` has it for a text that is only read. */
function factOf(item: Node) {
  const line = item.firstChild!;
  const text = line.firstChild;
  const isPlain =
    item.childCount === 1 &&
    item.attrs.isDone === null &&
    line.type === nodes.paragraph &&
    text?.isText &&
    text.marks.length === 0;
  const fact = isPlain ? factIn(text.text!) : undefined;
  return (
    fact && {
      ...fact,
      confidence: line.childCount === 1 ? fact.confidence : undefined,
    }
  );
}

/** Whether an answer ends with facts, which stand beside each other below it. */
export function hasFacts(answer: Node) {
  const last = answer.lastChild!;
  return (
    last.type === nodes.bullet_list &&
    last.children.every((item) => factOf(item) !== undefined)
  );
}

function noteLooks(note: Node, at: number, from: number): Decoration[] {
  const title = note.firstChild!;
  const isWritten = from > at + 1 + title.nodeSize && from < at + note.nodeSize;
  const looks: Decoration[] = [];
  if (title.content.size === 0)
    looks.push(
      Decoration.node(at + 1, at + 1 + title.nodeSize, {
        class: styles.empty,
        "data-placeholder": noteKinds[note.attrs.kind as NoteKind].name,
      }),
    );
  // Where the cursor is, a note is open.
  if (note.attrs.fold && isWritten)
    looks.push(Decoration.node(at, at + note.nodeSize, { "data-written": "" }));
  return looks;
}

function answerLooks(answer: Node, at: number): Decoration[] {
  const looks: Decoration[] = [];
  const on = (node: Node, at: number, attrs: Record<string, string>) =>
    looks.push(Decoration.node(at, at + node.nodeSize, attrs));
  const question = answer.firstChild!;
  if (question.content.size === 0)
    on(question, at + 1, {
      class: styles.empty,
      "data-placeholder": "What is the question?",
    });
  const isWithFacts = hasFacts(answer);
  const says = answer.children.slice(1, isWithFacts ? -1 : undefined);
  const isOpen = says.every(isEmptyLine);
  on(answer, at, { "data-answer": isOpen ? "open" : "given" });
  const start = at + 1 + question.nodeSize;
  const [first] = says;
  if (isOpen && first)
    on(first, start, {
      class: styles.empty,
      "data-unanswered": "",
      "data-placeholder": UNANSWERED,
    });
  const words = first?.type === nodes.paragraph ? first.firstChild : null;
  if (words?.isText) {
    const isBold = words.marks.some(({ type }) => type.name === "strong");
    const length = verdictIn(words.text!, isBold);
    if (length > 0)
      looks.push(
        Decoration.inline(start + 1, start + 1 + length, {
          "data-verdict": "",
        }),
      );
  }
  if (isWithFacts) {
    const list = answer.lastChild!;
    const listAt = at + answer.nodeSize - 1 - list.nodeSize;
    on(list, listAt, { "data-facts": "" });
    list.forEach((item, offset) => {
      const itemAt = listAt + 1 + offset;
      const { name, confidence } = factOf(item)!;
      if (confidence) on(item, itemAt, { "data-confidence": confidence });
      looks.push(
        Decoration.inline(itemAt + 2, itemAt + 2 + name, { "data-name": "" }),
      );
    });
  }
  return looks;
}

/** What the title of a step without words asks for. */
function stepLooks(walkthrough: Node, at: number): Decoration[] {
  const looks: Decoration[] = [];
  walkthrough.forEach((step, offset) => {
    const title = step.firstChild!;
    const titleAt = at + 1 + offset + 1;
    if (title.content.size === 0)
      looks.push(
        Decoration.node(titleAt, titleAt + title.nodeSize, {
          class: styles.empty,
          "data-placeholder": "What is this step about?",
        }),
      );
  });
  return looks;
}

/** The chosen option of a comparison, and the cells that answer with one word. */
function comparisonLooks(table: Node, at: number): Decoration[] {
  const looks: Decoration[] = [];
  const chosen = chosenIn(table);
  table.forEach((row, rowAt, place) => {
    row.forEach((cell, cellAt, column) => {
      const start = at + 1 + rowAt + 1 + cellAt;
      if (column === chosen)
        looks.push(
          Decoration.node(start, start + cell.nodeSize, { "data-chosen": "" }),
        );
      const words = cell.firstChild;
      const answer =
        place > 0 && column > 0 && words?.marks.length === 0
          ? answerIn(words.text!)
          : undefined;
      if (answer)
        looks.push(
          Decoration.inline(start + 1, start + 1 + answer.length, {
            "data-says": answer.says,
          }),
        );
    });
  });
  return looks;
}

/**
 * How notes, answers and comparisons look while they are written: the same as where they are only read. What is large and what is a
 * fact follows from the words, so there is nothing to choose.
 */
export const boxLooks = new Plugin({
  props: {
    decorations({ doc, selection }) {
      const looks: Decoration[] = [];
      doc.forEach((node, at) => {
        if (node.type === nodes.note)
          looks.push(...noteLooks(node, at, selection.from));
        if (node.type === nodes.answer) looks.push(...answerLooks(node, at));
        if (node.type === nodes.walkthrough) looks.push(...stepLooks(node, at));
        if (node.attrs.look === "comparison")
          looks.push(...comparisonLooks(node, at));
      });
      return looks.length > 0 ? DecorationSet.create(doc, looks) : null;
    },
  },
});
