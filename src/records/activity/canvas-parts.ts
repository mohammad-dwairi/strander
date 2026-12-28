import type { Canvas } from "../../ipc/types/canvas";
import type { CanvasNode } from "../../ipc/types/canvas-node";
import type { TextStates } from "../../ipc/types/text-states";
import { shapeName } from "../canvas";
import { blocksOf } from "./blocks";
import type { Part } from "./part";

export const text = (name: string, text: string): Part => ({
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

export function canvasParts(
  canvas: Canvas,
  known: readonly CanvasNode[],
): Part[] {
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
export function nodesOf({
  before,
  after,
}: Extract<TextStates, { of: "item" }>) {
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
