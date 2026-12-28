import { isSequence } from "../../../components/diagram-text";
import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import type { LineChange } from "../../../ipc/types/line-change";
import type { NewLine } from "../../../ipc/types/new-line";
import type { NewPart } from "../../../ipc/types/new-part";
import {
  boundsOf,
  type Box,
  boxBetween,
  curveBetween,
  doTouch,
  endsOf,
  GRID,
  isWithin,
  nearestSides,
  type Point,
  toGrid,
} from "../geometry";
import { laidOut } from "../layout";
import { readDiagram, sequenceCard } from "../mermaid";
import {
  around,
  hasRoomFor,
  join,
  lineBetween,
  move,
  openSpot,
  type Parts,
  usualEnds,
} from "../state";
import { ChangeError } from "./change-error";
import { colourOf, ends, nodeOf } from "./nodes";

export const lineWords = (line: NewLine | LineChange): Partial<CanvasEdge> => ({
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

export function added(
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

export function drawn(
  canvas: Canvas,
  text: string,
  newId: () => string,
): Canvas {
  if (!isSequence(text)) return put(canvas, readDiagram(text));
  const card = { ...sequenceCard(text), id: newId(), x: 0, y: 0, colour: null };
  return put(canvas, { nodes: [{ type: "text", ...card }], edges: [] });
}
