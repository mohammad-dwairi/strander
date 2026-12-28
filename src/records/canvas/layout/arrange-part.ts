import { Graph, layout as arrange } from "@dagrejs/dagre";
import { wrapped } from "../../../components/diagram-text";
import type { Bend } from "../../../ipc/types/bend";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import { boundsOf, type Box, middleOf, type Point, pointOn } from "../geometry";
import { isGroup } from "../state";
import { type Direction, flow } from "./direction";
import { withinReason } from "./parts";

/** The most bends that the core takes for one line. */
const MOST_BENDS = 20;

/** The room in a group around what is in it. */
const MARGIN = 28;

/** Lays out nodes that hang together, from the corner of the board. */
export function arrangePart(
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
