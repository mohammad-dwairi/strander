import { Graph, layout as arrange } from "@dagrejs/dagre";
import { wrapped } from "../../components/diagram/textSize";
import type { Bend } from "../../ipc/types/Bend";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { Side } from "../../ipc/types/Side";
import { type Ids, isGroup, move, withContents } from "./boardState";
import {
  type Box,
  boundsOf,
  GRID,
  isWithin,
  middleOf,
  pointOn,
  type Point,
} from "./geometry";

/** Which way a diagram goes: down, up, right or left. */
export type Direction = "TB" | "BT" | "LR" | "RL";

/** The side that a line leaves on its way, and the one it arrives at. */
const flow: Record<Direction, readonly [Side, Side]> = {
  TB: ["bottom", "top"],
  BT: ["top", "bottom"],
  LR: ["right", "left"],
  RL: ["left", "right"],
};

/** The way that most of the lines go already. */
export function directionOf(edges: readonly CanvasEdge[]): Direction {
  const counts = (Object.keys(flow) as Direction[]).map((direction) => {
    const [out, into] = flow[direction];
    return {
      direction,
      count: edges.filter(
        ({ fromSide, toSide }) => fromSide === out && toSide === into,
      ).length,
    };
  });
  return counts.reduce((most, one) => (one.count > most.count ? one : most))
    .direction;
}

/** The most bends that the core takes for one line. */
const MOST_BENDS = 20;
/** The room in a group around what is in it. */
const MARGIN = 28;

/** The innermost group that each node lies in. */
function parentsOf(nodes: readonly CanvasNode[]) {
  const groups = nodes
    .filter(isGroup)
    .toSorted((a, b) => a.width * a.height - b.width * b.height);
  return new Map(
    nodes.map((node) => [
      node.id,
      groups.find(
        (group) =>
          group !== node &&
          isWithin(node, group) &&
          // Two groups of the same box are not in each other.
          (!isGroup(node) ||
            node.width * node.height < group.width * group.height),
      )?.id,
    ]),
  );
}

/** Parts the nodes into those that lines or groups hold together. */
function partsOf(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  parents: ReadonlyMap<string, string | undefined>,
) {
  const head = new Map(nodes.map(({ id }) => [id, id]));
  const find = (id: string): string => {
    let top = id;
    while (head.get(top) !== top) top = head.get(top)!;
    head.set(id, top);
    return top;
  };
  for (const { fromNode, toNode } of edges)
    head.set(find(fromNode), find(toNode));
  for (const [id, parent] of parents)
    if (parent) head.set(find(id), find(parent));
  const parts = new Map<string, CanvasNode[]>();
  for (const node of nodes) {
    const top = find(node.id);
    parts.set(top, [...(parts.get(top) ?? []), node]);
  }
  return parts;
}

/** About how many rows each line goes down, which is what makes a layout take long. */
function spansOf(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
): ReadonlyMap<CanvasEdge, number> {
  const rows = new Map(nodes.map(({ id }) => [id, 0]));
  const waiting = new Map(nodes.map(({ id }) => [id, 0]));
  const out = new Map(nodes.map(({ id }) => [id, [] as string[]]));
  for (const { fromNode, toNode } of edges) {
    if (fromNode === toNode) continue;
    out.get(fromNode)!.push(toNode);
    waiting.set(toNode, waiting.get(toNode)! + 1);
  }
  while (waiting.size > 0) {
    // In a circle everybody waits, and the first of them goes on.
    let next = waiting.keys().next().value!;
    for (const [id, count] of waiting)
      if (count === 0) {
        next = id;
        break;
      }
    waiting.delete(next);
    for (const to of out.get(next)!) {
      const count = waiting.get(to);
      if (count === undefined) continue;
      waiting.set(to, count - 1);
      rows.set(to, Math.max(rows.get(to)!, rows.get(next)! + 1));
    }
  }
  return new Map(
    edges.map((edge) => [
      edge,
      Math.abs(rows.get(edge.toNode)! - rows.get(edge.fromNode)!),
    ]),
  );
}

/** The most rows that all lines of one part may cross. What people draw has some hundreds. */
const MOST_ROWS_CROSSED = 3_000;

/** The lines that the layout sees to, the short ones first, so that no text can hold the window. The others go straight. */
function withinReason(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
) {
  const spans = spansOf(nodes, edges);
  let left = MOST_ROWS_CROSSED;
  return new Set(
    edges
      .toSorted((a, b) => spans.get(a)! - spans.get(b)!)
      .filter((edge) => (left -= spans.get(edge)!) >= 0),
  );
}

/** Lays out nodes that hang together, from the corner of the board. */
function arrangePart(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  parents: ReadonlyMap<string, string | undefined>,
  direction: Direction,
) {
  const graph = new Graph({ compound: true, multigraph: true });
  const hasEnds = edges.some(({ fromLabel, toLabel }) => fromLabel || toLabel);
  graph.setGraph({
    rankdir: direction,
    nodesep: 44,
    edgesep: 24,
    ranksep: hasEnds ? 84 : 64,
  });
  const full = new Set(parents.values());
  const boxes = new Map(nodes.map((node) => [node.id, node]));
  for (const { id, width, height } of nodes)
    graph.setNode(id, full.has(id) ? {} : { width, height });
  for (const { id } of nodes) {
    const parent = parents.get(id);
    if (parent) graph.setParent(id, parent);
  }
  // The layout knows no line to a group that has something in it. Where such a line arrives, what comes first in the
  // group stands for it, and where it leaves, what comes last.
  const standIn = (id: string, end: "fromNode" | "toNode"): string => {
    if (!full.has(id)) return id;
    const inside = nodes.filter((node) => parents.get(node.id) === id);
    const ids = new Set(inside.map((node) => node.id));
    const own = edges.filter(
      ({ fromNode, toNode }) => ids.has(fromNode) && ids.has(toNode),
    );
    const at = inside.filter((node) =>
      own.every(
        (edge) => edge[end] !== node.id || edge.fromNode === edge.toNode,
      ),
    );
    const best = at.length > 0 ? at : inside;
    return standIn(best[Math.floor(best.length / 2)].id, end);
  };
  const isUnder = (id: string, group: string): boolean => {
    const parent = parents.get(id);
    return parent !== undefined && (parent === group || isUnder(parent, group));
  };
  /** Not from a group to what is in it, or to itself. */
  const isLed = ({ fromNode, toNode }: CanvasEdge) =>
    !isUnder(fromNode, toNode) &&
    !isUnder(toNode, fromNode) &&
    !(fromNode === toNode && full.has(fromNode));
  const near = withinReason(nodes, edges);
  const led = new Set(edges.filter((edge) => near.has(edge) && isLed(edge)));
  for (const { id, fromNode, toNode, label } of led) {
    const words = wrapped(label, 200);
    graph.setEdge(
      standIn(fromNode, "fromNode"),
      standIn(toNode, "toNode"),
      label
        ? { width: words.width + 24, height: words.height + 10, labelpos: "c" }
        : { width: 0, height: 0 },
      id,
    );
  }
  arrange(graph);

  const placed = new Map<string, Box>();
  const put = (id: string): Box => {
    const before = placed.get(id);
    if (before) return before;
    const node = boxes.get(id)!;
    const { x, y } = graph.node(id) as Point;
    let box: Box = {
      x: x - node.width / 2,
      y: y - node.height / 2,
      width: node.width,
      height: node.height,
    };
    if (full.has(id)) {
      const inside = nodes.filter((node) => parents.get(node.id) === id);
      const all = boundsOf(inside.map((node) => put(node.id)))!;
      // The name of a group within stands over it.
      const above = inside.some((node) => isGroup(node)) ? 2 * MARGIN : MARGIN;
      box = {
        x: all.x - MARGIN,
        y: all.y - above,
        width: all.width + 2 * MARGIN,
        height: all.height + above + MARGIN,
      };
    }
    placed.set(id, box);
    return box;
  };
  for (const { id } of nodes) put(id);

  const [out, into] = flow[direction];
  const isUpright = out === "bottom" || out === "top";
  const isForward = (from: Box, to: Box) => {
    const middle = (box: Box) =>
      isUpright ? box.y + box.height / 2 : box.x + box.width / 2;
    const by = middle(to) - middle(from);
    return direction === "TB" || direction === "LR" ? by >= 0 : by <= 0;
  };
  const leaves = [...placed]
    .filter(([id]) => !full.has(id))
    .map(([, box]) => box);
  const sided = edges.map((edge): CanvasEdge => {
    const { id, fromNode, toNode } = edge;
    const from = placed.get(fromNode)!;
    const to = placed.get(toNode)!;
    if (fromNode === toNode) {
      const side = isUpright ? "right" : "bottom";
      return { ...edge, fromSide: side, toSide: side, bends: [] };
    }
    const isBack = !isForward(from, to);
    const [fromSide, toSide] = isBack ? [into, out] : [out, into];
    const next = { ...edge, fromSide, toSide, bends: [] };
    if (!led.has(edge) || full.has(fromNode) || full.has(toNode)) return next;
    const way = graph.edge(
      standIn(fromNode, "fromNode"),
      standIn(toNode, "toNode"),
      id,
    ) as Point & {
      readonly points: readonly Point[];
    };
    const bends = bendsOf(way, leaves, isUpright, edge.label);
    if (!isBack) return { ...next, bends };
    // One that goes back stands out: it leaves at the side, and comes back at the same side.
    const across = (point: Point) => (isUpright ? point.x : point.y);
    const [before, after] = isUpright
      ? (["left", "right"] as const)
      : (["top", "bottom"] as const);
    const mean = [from, to].map(middleOf).map(across);
    const isAfter = bends.every((bend) => 2 * across(bend) > mean[0] + mean[1]);
    const side = isAfter ? after : before;
    // Where its way is not beside both nodes, it would have to turn round in front of one.
    const isBeside = bends.every((bend) =>
      [from, to].every((box) => {
        const edge = across(pointOn(box, side));
        return isAfter ? across(bend) > edge + 8 : across(bend) < edge - 8;
      }),
    );
    if (!isBeside) return { ...next, bends };
    return { ...next, fromSide: side, toSide: side, bends };
  });
  return { placed, edges: sided };
}

/**
 * Where a line bends on its way. Beside the nodes that it passes it has two bends, before and after them, and goes
 * straight between these. Its label is on the one in the middle.
 */
function bendsOf(
  { x, y, points }: Point & { readonly points: readonly Point[] },
  nodes: readonly Box[],
  isUpright: boolean,
  label: string,
): Bend[] {
  const near = (one: number, other: number) => Math.abs(one - other) < 1;
  const bends = points.slice(1, -1).flatMap((point): Bend[] => {
    if (label && near(point.x, x) && near(point.y, y)) return [point];
    const row = nodes.filter((node) =>
      isUpright
        ? near(node.y + node.height / 2, point.y)
        : near(node.x + node.width / 2, point.x),
    );
    if (row.length === 0) return [];
    const half =
      Math.max(...row.map((node) => (isUpright ? node.height : node.width))) /
      2;
    const isBack = isUpright
      ? points[0].y > points.at(-1)!.y
      : points[0].x > points.at(-1)!.x;
    const by = isBack ? -half : half;
    return isUpright
      ? [
          { x: point.x, y: point.y - by },
          { x: point.x, y: point.y + by },
        ]
      : [
          { x: point.x - by, y: point.y },
          { x: point.x + by, y: point.y },
        ];
  });
  // The middle one stays in the middle.
  const over = Math.max(0, Math.ceil((bends.length - MOST_BENDS) / 2));
  return bends
    .slice(over, bends.length - over)
    .map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
}

/** Puts parts beside and below each other, in rows of about the form of a screen. */
function pack(boxes: readonly Box[]): Point[] {
  const gap = 4 * GRID;
  const area = boxes.reduce(
    (sum, { width, height }) => sum + (width + gap) * (height + gap),
    0,
  );
  const most = Math.max(
    ...boxes.map(({ width }) => width),
    Math.sqrt(area) * 1.5,
  );
  let x = 0;
  let y = 0;
  let high = 0;
  return boxes.map(({ width, height }) => {
    if (x > 0 && x + width > most) {
      x = 0;
      y += high + gap;
      high = 0;
    }
    const spot = { x, y };
    x += width + gap;
    high = Math.max(high, height);
    return spot;
  });
}

/** Lays out whole nodes and the lines between them, each part that hangs together by itself. */
function arrangeAll(
  { nodes, edges }: Canvas,
  parents: ReadonlyMap<string, string | undefined>,
  direction: Direction,
): Canvas {
  const parts = [...partsOf(nodes, edges, parents).values()].map((nodes) => {
    const ids = new Set(nodes.map(({ id }) => id));
    const own = edges.filter(({ fromNode }) => ids.has(fromNode));
    const part = arrangePart(nodes, own, parents, direction);
    return { ...part, box: boundsOf([...part.placed.values()])! };
  });
  // What hangs together stands first, and what is alone after it.
  const sorted = parts.toSorted(
    (a, b) => Number(b.placed.size > 1) - Number(a.placed.size > 1),
  );
  const spots = pack(sorted.map(({ box }) => box));
  const places = new Map<string, Box>();
  const lines = new Map<string, CanvasEdge>();
  sorted.forEach(({ placed, edges, box }, index) => {
    const by = { x: spots[index].x - box.x, y: spots[index].y - box.y };
    for (const [id, own] of placed)
      places.set(id, { ...own, x: own.x + by.x, y: own.y + by.y });
    for (const edge of edges)
      lines.set(edge.id, {
        ...edge,
        bends: edge.bends.map(({ x, y }) => ({
          x: Math.round(x + by.x),
          y: Math.round(y + by.y),
        })),
      });
  });
  return {
    nodes: nodes.map((node) => {
      const { x, y, width, height } = places.get(node.id)!;
      return {
        ...node,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
      };
    }),
    edges: edges.map((edge) => lines.get(edge.id)!),
  };
}

/** Lays out a diagram that has no places yet. `parents` has the group of each node that is in one. */
export const laidOut = (
  diagram: Canvas,
  parents: ReadonlyMap<string, string | undefined>,
  direction: Direction,
) => arrangeAll(diagram, parents, direction);

/** The nodes that a layout of the chosen ones arranges: those with what is in them, or all when none is chosen. */
export const arranged = ({ nodes }: Canvas, ids: Ids): Ids =>
  ids.size > 0 ? withContents(nodes, ids) : new Set(nodes.map(({ id }) => id));

/** Arranges the chosen nodes anew, or all of them, where they are now. The way of their lines stays. */
export function tidied(canvas: Canvas, ids: Ids): Canvas {
  const all = arranged(canvas, ids);
  const some: Canvas = {
    nodes: canvas.nodes.filter(({ id }) => all.has(id)),
    edges: canvas.edges.filter(
      ({ fromNode, toNode }) => all.has(fromNode) && all.has(toNode),
    ),
  };
  if (some.nodes.length < 2) return canvas;
  // From the upper left on, so that what stood first stays first.
  const sorted = some.nodes.toSorted((a, b) => a.y - b.y || a.x - b.x);
  const next = arrangeAll(
    { nodes: sorted, edges: some.edges },
    parentsOf(some.nodes),
    directionOf(some.edges),
  );
  const before = boundsOf(some.nodes)!;
  const after = boundsOf(next.nodes)!;
  const inside = move(next, all, {
    x: before.x - after.x,
    y: before.y - after.y,
  });
  const nodes = new Map(inside.nodes.map((node) => [node.id, node]));
  const edges = new Map(inside.edges.map((edge) => [edge.id, edge]));
  return {
    nodes: canvas.nodes.map((node) => nodes.get(node.id) ?? node),
    edges: canvas.edges.map((edge) => {
      const own = edges.get(edge.id);
      if (own) return own;
      // A line to what stayed goes straight again.
      const isMoved = all.has(edge.fromNode) || all.has(edge.toNode);
      return isMoved ? { ...edge, bends: [] } : edge;
    }),
  };
}
