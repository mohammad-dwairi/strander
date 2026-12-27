import { isSequence } from "../../components/diagram/source";
import { wrapped } from "../../components/diagram/textSize";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasChanges } from "../../ipc/types/CanvasChanges";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { EndSign } from "../../ipc/types/EndSign";
import type { LineChange } from "../../ipc/types/LineChange";
import type { LineEnd } from "../../ipc/types/LineEnd";
import type { NewLine } from "../../ipc/types/NewLine";
import type { NewPart } from "../../ipc/types/NewPart";
import type { PartChange } from "../../ipc/types/PartChange";
import type { PartColor } from "../../ipc/types/PartColor";
import type { PartKind } from "../../ipc/types/PartKind";
import type { Shape } from "../../ipc/types/Shape";
import {
  around,
  change,
  emptyShape,
  firstSize,
  grown,
  hasRoomFor,
  join,
  leastSize,
  lineBetween,
  move,
  openSpot,
  type Parts,
  putNode,
  remove,
  toFront,
  usualEnds,
  withContents,
} from "./boardState";
import {
  type Box,
  boundsOf,
  boxBetween,
  curveBetween,
  doTouch,
  endsOf,
  GRID,
  isWithin,
  nearestSides,
  type Point,
  toGrid,
} from "./geometry";
import { laidOut, tidied } from "./layout";
import { readDiagram } from "./mermaid/read";
import { sequenceCard } from "./mermaid/sequenceCard";
import { fitted, hasRows } from "./shapes";

/** Why a canvas cannot be changed so, in words for whoever asked. */
export class ChangeError extends Error {}

const colourOf = (color: PartColor) => (color === "none" ? null : color);

const ends: Readonly<Record<EndSign, LineEnd>> = {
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

function nodeOf(part: NewPart, id: string): CanvasNode {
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

const lineWords = (line: NewLine | LineChange): Partial<CanvasEdge> => ({
  ...(line.label != null && { label: line.label }),
  ...(line.from_label != null && { fromLabel: line.from_label }),
  ...(line.to_label != null && { toLabel: line.to_label }),
  ...(line.from_end && { fromEnd: ends[line.from_end] }),
  ...(line.to_end && { toEnd: ends[line.to_end] }),
  ...(line.dashed != null && {
    style: line.dashed ? ("dashed" as const) : ("solid" as const),
  }),
  ...(line.color && { colour: colourOf(line.color) }),
});

function changedNode(node: CanvasNode, to: PartChange): CanvasNode {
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
function placedAs(canvas: Canvas, to: PartChange): Canvas {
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

/** Where the lines run, as boxes, one from each point of a line to its next. */
function linesOf({ nodes, edges }: Canvas): Box[] {
  const boxes = new Map(nodes.map((node) => [node.id, node]));
  return edges.flatMap((edge) => {
    const { from, to } = endsOf(
      edge,
      boxes.get(edge.fromNode)!,
      boxes.get(edge.toNode)!,
    );
    const between = edge.bends.length
      ? edge.bends
      : [curveBetween(from, to).middle];
    const points = [from.point, ...between, to.point];
    return points.slice(1).map((point, at) => boxBetween(points[at], point));
  });
}

/** Where new things go: beside what they are joined to when there is room, and else below everything. */
function spotFor(canvas: Canvas, box: Box, beside?: CanvasNode): Point {
  const { nodes } = canvas;
  const all = boundsOf(nodes);
  if (!all) return { x: 0, y: 0 };
  if (beside) {
    const far = { x: box.width + 12 * GRID, y: box.height + 12 * GRID };
    const seen = {
      x: beside.x - far.x,
      y: beside.y - far.y,
      width: beside.width + 2 * far.x,
      height: beside.height + 2 * far.y,
    };
    const spot = openSpot(nodes, box, seen, linesOf(canvas));
    const put = { ...box, ...spot };
    // With no room, that is a place in the middle, over others.
    if (!nodes.some((node) => doTouch(put, node) && node.type !== "group"))
      return spot;
  }
  return { x: toGrid(all.x), y: toGrid(all.y + all.height) + 4 * GRID };
}

function put(canvas: Canvas, some: Parts, beside?: CanvasNode): Canvas {
  if (some.nodes.length === 0) return canvas;
  if (!hasRoomFor(canvas, some))
    throw new ChangeError(
      "This canvas has no room for all of it. A canvas holds 500 parts, 1000 lines and 200000 characters.",
    );
  const box = boundsOf(some.nodes)!;
  const spot = spotFor(canvas, box, beside);
  const ids = new Set(some.nodes.map(({ id }) => id));
  const by = { x: Math.round(spot.x - box.x), y: Math.round(spot.y - box.y) };
  return join(canvas, move(some, ids, by));
}

/** Puts new things into a group that is there, below what is in it, and makes it and those around it large enough. */
function putInto(canvas: Canvas, some: Parts, groupId: string): Canvas {
  const group = canvas.nodes.find(({ id }) => id === groupId)!;
  const inside = canvas.nodes.filter(
    (node) => node !== group && isWithin(node, group),
  );
  const box = boundsOf(some.nodes)!;
  const below = boundsOf(inside);
  const spot = {
    x: group.x + 2 * GRID,
    y: (below ? below.y + below.height : group.y + GRID) + GRID,
  };
  const ids = new Set(some.nodes.map(({ id }) => id));
  const moved = move(some, ids, {
    x: Math.round(spot.x - box.x),
    y: Math.round(spot.y - box.y),
  });
  const outer = canvas.nodes.filter(
    (node) => node.type === "group" && node !== group && isWithin(group, node),
  );
  const to = { ...box, ...spot };
  const nodes = [group, ...outer].reduce<readonly CanvasNode[]>(
    (nodes, { id }) =>
      nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              width: Math.max(node.width, to.x + to.width + 2 * GRID - node.x),
              height: Math.max(
                node.height,
                to.y + to.height + 2 * GRID - node.y,
              ),
            }
          : node,
      ),
    canvas.nodes,
  );
  return join({ ...canvas, nodes: [...nodes] }, moved);
}

function added(
  canvas: Canvas,
  parts: readonly NewPart[],
  lines: readonly NewLine[],
  newId: () => string,
): Canvas {
  const there = new Map(canvas.nodes.map((node) => [node.id, node]));
  const keys = new Map<string, string>();
  for (const { key } of parts) {
    if (keys.has(key) || there.has(key))
      throw new ChangeError(`Two parts have the key “${key}”.`);
    keys.set(key, newId());
  }
  const idOf = (name: string) => {
    const id = keys.get(name) ?? (there.has(name) ? name : undefined);
    if (!id)
      throw new ChangeError(
        `“${name}” is neither the key of a new part nor the id of one on this canvas.`,
      );
    return id;
  };
  const nodes = new Map(
    parts.map((part) => {
      const id = keys.get(part.key)!;
      return [id, nodeOf(part, id)] as const;
    }),
  );
  const nodeAt = (id: string) => nodes.get(id) ?? there.get(id);

  const parents = new Map<string, string>();
  /** The groups that are drawn around what is there, once that has its place. */
  const frames = new Map<string, readonly string[]>();
  for (const { key, group, around } of parts) {
    const id = keys.get(key)!;
    if (around?.length) frames.set(id, around.map(idOf));
    if (group == null) continue;
    const parent = idOf(group);
    if (nodeAt(parent)?.type !== "group")
      throw new ChangeError(`“${group}” is no group.`);
    parents.set(id, parent);
  }
  for (const id of parents.keys()) {
    let parent = parents.get(id);
    for (let deep = 0; parent; parent = parents.get(parent))
      if (parent === id || ++deep > parts.length)
        throw new ChangeError("A group cannot be in itself.");
  }
  // What goes into a frame comes to stand beside what it is around.
  const besideOf = (id: string): string | undefined => {
    const parent = parents.get(id);
    if (!parent) return undefined;
    return frames.has(parent) ? frames.get(parent)![0] : besideOf(parent);
  };

  const edges = lines.map((line): CanvasEdge => {
    const [from, to] = [idOf(line.from), idOf(line.to)];
    return {
      ...lineBetween(newId(), [from, "bottom"], [to, "top"]),
      ...usualEnds(nodeAt(from), nodeAt(to)),
      ...lineWords(line),
    };
  });

  // What is new and goes to one place is laid out by itself: into each group that is there, and beside everything.
  const goal = (id: string): string | undefined => {
    const parent = parents.get(id);
    return parent && there.has(parent) ? parent : parent && goal(parent);
  };
  const blocks = new Map<string | undefined, CanvasNode[]>();
  for (const node of nodes.values()) {
    if (frames.has(node.id)) continue;
    const at = goal(node.id);
    blocks.set(at, [...(blocks.get(at) ?? []), node]);
  }
  let next = canvas;
  for (const [group, own] of blocks) {
    const ids = new Set(own.map(({ id }) => id));
    const between = edges.filter(
      ({ fromNode, toNode }) => ids.has(fromNode) && ids.has(toNode),
    );
    const inner = new Map(
      own.map(({ id }) => {
        const parent = parents.get(id);
        return [id, parent && ids.has(parent) ? parent : undefined];
      }),
    );
    const some = laidOut({ nodes: own, edges: between }, inner, "TB");
    if (group) {
      if (!hasRoomFor(next, some))
        throw new ChangeError("This canvas has no room for all of it.");
      next = putInto(next, some, group);
      continue;
    }
    const joined = edges.flatMap(({ fromNode, toNode }) =>
      ids.has(fromNode) !== ids.has(toNode)
        ? [ids.has(fromNode) ? toNode : fromNode]
        : [],
    );
    const beside = [...joined, ...own.map(({ id }) => besideOf(id))].find(
      (id) => id && there.has(id),
    );
    next = put(next, some, beside ? there.get(beside) : undefined);
  }
  // The inner frames first, since an outer one goes around them.
  const deep = (id: string): number => {
    const parent = parents.get(id);
    return parent ? 1 + deep(parent) : 0;
  };
  for (const [id, own] of [...frames].toSorted(
    ([a], [b]) => deep(b) - deep(a),
  )) {
    const inside = next.nodes.filter(
      (node) => own.includes(node.id) || parents.get(node.id) === id,
    );
    next = {
      ...next,
      nodes: [{ ...nodes.get(id)!, ...around(inside)! }, ...next.nodes],
    };
  }
  const known = new Set(next.edges.map((edge) => edge.id));
  const boxes = new Map(next.nodes.map((node) => [node.id, node]));
  const others = edges.flatMap((edge): CanvasEdge[] => {
    if (known.has(edge.id)) return [];
    const [from, to] = [boxes.get(edge.fromNode)!, boxes.get(edge.toNode)!];
    const [fromSide, toSide] =
      from === to ? (["right", "right"] as const) : nearestSides(from, to);
    return [{ ...edge, fromSide, toSide }];
  });
  return { ...next, edges: [...next.edges, ...others] };
}

function drawn(canvas: Canvas, text: string, newId: () => string): Canvas {
  if (!isSequence(text)) return put(canvas, readDiagram(text));
  const card = { ...sequenceCard(text), id: newId(), x: 0, y: 0, colour: null };
  return put(canvas, { nodes: [{ type: "text", ...card }], edges: [] });
}

/**
 * Makes all of these changes to a canvas, for somebody who does not see it: they say what is on it and what belongs
 * together, and this gives everything its size and its place. What is there and is not named stays as it is.
 */
export function changed(
  canvas: Canvas,
  changes: CanvasChanges,
  newId: () => string,
): Canvas {
  const parts = new Set(canvas.nodes.map(({ id }) => id));
  const lines = new Set(canvas.edges.map(({ id }) => id));
  for (const id of changes.remove)
    if (!parts.has(id) && !lines.has(id))
      throw new ChangeError(`Nothing on this canvas has the id “${id}”.`);
  let next = remove(canvas, new Set(changes.remove));
  for (const to of changes.change_parts) {
    if (!next.nodes.some(({ id }) => id === to.id))
      throw new ChangeError(`No part of this canvas has the id “${to.id}”.`);
    next = placedAs(
      change(next, to.id, (node) => changedNode(node, to)),
      to,
    );
  }
  for (const to of changes.change_lines) {
    if (!next.edges.some(({ id }) => id === to.id))
      throw new ChangeError(`No line of this canvas has the id “${to.id}”.`);
    next = {
      ...next,
      edges: next.edges.map((edge) =>
        edge.id === to.id ? { ...edge, ...lineWords(to) } : edge,
      ),
    };
  }
  next = added(next, changes.add_parts, changes.add_lines, newId);
  if (changes.diagram != null) next = drawn(next, changes.diagram, newId);
  if (changes.background) next = { ...next, background: changes.background };
  return changes.tidy ? tidied(next, new Set()) : next;
}
