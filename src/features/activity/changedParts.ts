import { newSentences } from "../../components/sentences";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { Decision } from "../../ipc/types/Decision";
import type { TextStates } from "../../ipc/types/TextStates";
import { shapeName } from "../canvas/shapes";
import { sectionWords } from "../items/kindWords";

/** A part of an item or a ticket, in the rows that it is compared by. */
export interface Part {
  readonly name: string;
  /** Whether each row has a number, as the steps of a plan. */
  readonly isNumbered: boolean;
  readonly rows: readonly string[];
}

const fence = /^\s*(`{3,}|~{3,})/;

/** The blocks of a text in Markdown. A blank line in code parts nothing. */
export function blocksOf(text: string) {
  const blocks: string[][] = [];
  let open: string | undefined;
  let isNew = true;
  for (const line of text.split("\n")) {
    if (!open && !line.trim()) {
      isNew = true;
      continue;
    }
    if (isNew) blocks.push([]);
    isNew = false;
    blocks.at(-1)!.push(line);
    const [, sign] = fence.exec(line) ?? [];
    if (!open) open = sign;
    else if (sign?.startsWith(open)) open = undefined;
  }
  return blocks.map((lines) => lines.join("\n"));
}

const decisionRow = ({ title, why, insteadOf }: Decision) =>
  [
    title && `**${title}**`,
    why && `Why: ${why}`,
    insteadOf && `Instead of: ${insteadOf}`,
  ]
    .filter(Boolean)
    .join("\n\n");

const text = (name: string, text: string): Part => ({
  name,
  isNumbered: false,
  rows: blocksOf(text),
});

/** A text that is no Markdown, as Markdown that shows its signs. */
const plain = (text: string) =>
  text
    .replace(/\s*\n\s*/g, " ")
    .replace(/[\\`*_[\]<>#|~&]/g, "\\$&")
    .replace(/^(\d*)([-+.)])/, "$1\\$2");

/** What a node says: a row for the person who compares two states of a canvas. */
function nodeRow(node: CanvasNode) {
  switch (node.type) {
    case "text":
    case "page":
      return node.text || (node.type === "page" ? "Empty sheet" : "Empty card");
    case "item":
      return "Card that shows an item";
    case "group":
      return node.label ? `Group: ${plain(node.label)}` : "Group";
    case "shape": {
      const kind = shapeName(node.shape);
      const { name, stereotype, fields, methods } = node;
      const more = [stereotype, ...fields, ...methods].filter(Boolean);
      return [
        name ? `${kind}: ${plain(name)}` : kind,
        more.map((line) => `- ${plain(line)}`).join("\n"),
      ]
        .filter(Boolean)
        .join("\n\n");
    }
  }
}

function canvasParts(canvas: Canvas, known: readonly CanvasNode[]): Part[] {
  // What was raised above the others has not changed, so a node keeps the place that it is first known by.
  const order = new Map(known.map(({ id }, at) => [id, at]));
  // A line between two shapes is still the same when one of them got another name.
  const names = new Map(
    known.map((node) => [node.id, nodeRow(node).split("\n")[0]]),
  );
  return [
    {
      name: "Cards and shapes",
      isNumbered: false,
      rows: [...canvas.nodes]
        .sort((one, other) => order.get(one.id)! - order.get(other.id)!)
        .map(nodeRow),
    },
    {
      name: "Lines",
      isNumbered: false,
      rows: canvas.edges.map(
        ({ fromNode, toNode, label, fromLabel, toLabel }) => {
          const words = [fromLabel, label, toLabel].filter(Boolean).map(plain);
          const ends = `${names.get(fromNode)} → ${names.get(toNode)}`;
          return words.length > 0 ? `${ends} (${words.join(", ")})` : ends;
        },
      ),
    },
  ];
}

/** The nodes of both states of a canvas, each once and as it was last. */
function nodesOf({ before, after }: Extract<TextStates, { of: "item" }>) {
  const all = new Map<string, CanvasNode>();
  for (const { content } of [before, after])
    if (content.kind === "canvas")
      for (const node of content.nodes) all.set(node.id, node);
  return [...all.values()];
}

/** The nodes of a canvas that a change added, or gave other words or another look. One that only moved is none. */
export function changedNodes(states: TextStates): string[] {
  if (states.of !== "item") return [];
  const { before, after } = states;
  if (before.content.kind !== "canvas" || after.content.kind !== "canvas")
    return [];
  const look = (node: CanvasNode) =>
    JSON.stringify({ ...node, x: 0, y: 0, width: 0, height: 0 });
  const known = new Map(before.content.nodes.map((node) => [node.id, node]));
  return after.content.nodes.flatMap((node) => {
    const old = known.get(node.id);
    return old && look(old) === look(node) ? [] : node.id;
  });
}

function partsOf(states: TextStates, which: "before" | "after"): Part[] {
  if (states.of === "ticket") {
    const { title, description } = states[which];
    return [text("Title", title), text("Description", description)];
  }
  const { title, content } = states[which];
  const name = text("Name", title);
  switch (content.kind) {
    case "plan":
      return [
        name,
        text(sectionWords.goal, content.goal),
        text(sectionWords.approach, content.approach),
        {
          name: sectionWords.decisions,
          isNumbered: false,
          rows: content.decisions.map(decisionRow),
        },
        { name: sectionWords.steps, isNumbered: true, rows: content.steps },
        text(sectionWords.openQuestions, content.openQuestions),
      ];
    case "canvas":
      return [name, ...canvasParts(content, nodesOf(states))];
    case "page":
      return [
        name,
        {
          name: "HTML",
          isNumbered: false,
          rows: content.html.split("\n").filter((line) => line.trim()),
        },
      ];
    default:
      return [name, text(sectionWords.text, content.text)];
  }
}

export interface Row {
  readonly text: string;
  /** Whether the other state is without it. */
  readonly isChanged: boolean;
}

/** The most rows of which each is compared with each. */
const MOST = 400;

/** Which rows of two lists are in both, in the same order. */
function compare(before: readonly string[], after: readonly string[]) {
  const longest = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  if (before.length <= MOST && after.length <= MOST)
    for (let one = before.length - 1; one >= 0; one -= 1)
      for (let other = after.length - 1; other >= 0; other -= 1)
        longest[one][other] =
          before[one] === after[other]
            ? longest[one + 1][other + 1] + 1
            : Math.max(longest[one + 1][other], longest[one][other + 1]);
  const kept = { before: new Set<number>(), after: new Set<number>() };
  let [one, other] = [0, 0];
  while (one < before.length && other < after.length) {
    if (before[one] === after[other]) {
      kept.before.add(one++);
      kept.after.add(other++);
    } else if (longest[one + 1][other] >= longest[one][other + 1]) one += 1;
    else other += 1;
  }
  const rows = (texts: readonly string[], kept: ReadonlySet<number>): Row[] =>
    texts.map((text, at) => ({ text, isChanged: !kept.has(at) }));
  return {
    before: rows(before, kept.before),
    after: rows(after, kept.after),
  };
}

export interface ChangedPart {
  readonly name: string;
  readonly isNumbered: boolean;
  readonly before: readonly Row[];
  readonly after: readonly Row[];
}

/** The parts that say something else after a change, each with what it said before. */
export function changedParts(states: TextStates): ChangedPart[] {
  const after = partsOf(states, "after");
  return partsOf(states, "before").flatMap(({ name, isNumbered, rows }, at) => {
    const now = after[at]?.rows ?? [];
    const compared = compare(rows, now);
    return [...compared.before, ...compared.after].some((row) => row.isChanged)
      ? [{ name, isNumbered, ...compared }]
      : [];
  });
}

/** The letters of every sentence that a change put into each part, by the name of the part. */
export const addedBy = (states: TextStates) =>
  new Map(
    changedParts(states).map(({ name, before, after }) => {
      const words = (rows: readonly Row[]) =>
        rows.map(({ text }) => text).join("\n\n");
      return [name, newSentences(words(before), words(after))] as const;
    }),
  );
