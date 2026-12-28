import { wrapped } from "../../../components/diagram-text";
import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import type { EndSign } from "../../../ipc/types/end-sign";
import type { LineEnd } from "../../../ipc/types/line-end";
import type { NewPart } from "../../../ipc/types/new-part";
import type { PartChange } from "../../../ipc/types/part-change";
import type { PartColor } from "../../../ipc/types/part-color";
import type { PartKind } from "../../../ipc/types/part-kind";
import type { Shape } from "../../../ipc/types/shape";
import { GRID, toGrid } from "../geometry";
import { fitted, hasRows } from "../shapes";
import {
  emptyShape,
  firstSize,
  grown,
  leastSize,
  move,
  putNode,
  toFront,
  withContents,
} from "../state";
import { ChangeError } from "./change-error";

export const colourOf = (color: PartColor) => (color === "none" ? null : color);

export const ends: Readonly<Record<EndSign, LineEnd>> = {
  none: "none",
  arrow: "arrow",
  open: "open",
  triangle: "triangle",
  diamond: "diamond",
  hollow_diamond: "hollowDiamond",
  one: "one",
  zero_or_one: "zeroOrOne",
  one_or_more: "oneOrMore",
  zero_or_more: "zeroOrMore",
};

type PlainKind = "card" | "page" | "item" | "group";

const isPlain = (kind: PartKind): kind is PlainKind =>
  ["card", "page", "item", "group"].includes(kind);

const shapeOf = (kind: Exclude<PartKind, PlainKind>): Shape =>
  kind === "table" ? "entity" : kind === "use_case" ? "useCase" : kind;

/** The size of a card that shows its text whole, unless it is long: then it scrolls, as one of the person does. */
function cardSize(text: string) {
  const width = text.length > 160 ? 380 : firstSize.text.width;
  const { height } = wrapped(text, width - 44);
  const high = Math.ceil((height * 1.25 + 32) / GRID) * GRID;
  return { width, height: Math.min(600, Math.max(80, high)) };
}

/** What only some shapes have, or why this one has it not. */
function rowsOf(
  shape: Shape,
  { stereotype, fields, methods }: NewPart | PartChange,
) {
  if (fields && !hasRows(shape))
    throw new ChangeError("Only a class and a table have `fields`.");
  if (methods && shape !== "class")
    throw new ChangeError("Only a class has `methods`.");
  if (stereotype && shape !== "class")
    throw new ChangeError("Only a class has a `stereotype`.");
  return {
    ...(stereotype != null && { stereotype }),
    ...(fields && { fields }),
    ...(methods && { methods }),
  };
}

export function nodeOf(part: NewPart, id: string): CanvasNode {
  const { kind, text } = part;
  const base = { id, x: 0, y: 0, colour: colourOf(part.color ?? "none") };
  const words = text ?? "";
  if (part.around && kind !== "group")
    throw new ChangeError("Only a group is drawn `around` others.");
  if (part.paper && kind !== "page")
    throw new ChangeError("Only a page has `paper`.");
  if (part.item && kind !== "item")
    throw new ChangeError("Only a part of the kind “item” shows an `item`.");
  if (!isPlain(kind)) {
    const shape = shapeOf(kind);
    const own = {
      ...emptyShape(shape),
      name: words,
      ...rowsOf(shape, part),
    };
    return { ...base, ...own, ...fitted(own) };
  }
  if (part.fields || part.methods || part.stereotype)
    throw new ChangeError("Only a class and a table have rows.");
  switch (kind) {
    case "card":
      return { type: "text", ...base, ...cardSize(words), text: words };
    case "page":
      return {
        type: "page",
        ...base,
        ...firstSize.page,
        paper: part.paper ?? "dark",
        text: words,
      };
    case "group":
      return { type: "group", ...base, ...firstSize.group, label: words };
    case "item":
      if (!part.item)
        throw new ChangeError("A part of the kind “item” names its `item`.");
      return {
        type: "item",
        ...base,
        ...firstSize.item,
        itemId: part.item,
      };
  }
}

export function changedNode(node: CanvasNode, to: PartChange): CanvasNode {
  const { text, color } = to;
  const next = { ...node, ...(color && { colour: colourOf(color) }) };
  if (to.paper) {
    if (next.type !== "page") throw new ChangeError("Only a page has `paper`.");
    next.paper = to.paper;
  }
  if (next.type === "shape") {
    const { kind } = to;
    if (kind && isPlain(kind))
      throw new ChangeError("A shape can only become another shape.");
    const shape = kind ? shapeOf(kind) : next.shape;
    const isRowed = hasRows(shape);
    const own: CanvasNode = {
      ...next,
      shape,
      ...(text != null && { name: text }),
      // What the new shape cannot show goes with the old one.
      ...(!isRowed && { fields: [] }),
      ...(shape !== "class" && { methods: [], stereotype: "" }),
      ...rowsOf(shape, to),
    };
    return grown(own);
  }
  if (to.kind) throw new ChangeError("Only a shape can become another one.");
  if (to.fields || to.methods || to.stereotype)
    throw new ChangeError("Only a class and a table have rows.");
  if (text == null) return next;
  switch (next.type) {
    case "group":
      return { ...next, label: text };
    case "item":
      throw new ChangeError(
        "This part shows an item, whose text is changed there.",
      );
    default:
      return { ...next, text };
  }
}

/** Gives a part the place and the size that were asked for, as a drag of a person does. */
export function placedAs(canvas: Canvas, to: PartChange): Canvas {
  const node = canvas.nodes.find(({ id }) => id === to.id)!;
  const ids = new Set([to.id]);
  let next = canvas;
  if (to.x != null || to.y != null)
    next = move(next, withContents(next.nodes, ids), {
      x: toGrid(to.x ?? node.x) - node.x,
      y: toGrid(to.y ?? node.y) - node.y,
    });
  if (to.width != null || to.height != null) {
    const least = leastSize(node);
    next = putNode(next, to.id, {
      width: Math.max(least.x, toGrid(to.width ?? node.width)),
      height: Math.max(least.y, toGrid(to.height ?? node.height)),
    });
  }
  return to.to_front ? toFront(next, ids) : next;
}
