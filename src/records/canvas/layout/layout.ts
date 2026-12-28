import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import { boundsOf, type Box, GRID, type Point } from "../geometry";
import { type Ids, move, type Parts, withContents } from "../state";
import { arrangePart } from "./arrange-part";
import { type Direction, directionOf } from "./direction";
import { parentsOf, partsOf } from "./parts";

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
  { nodes, edges }: Parts,
  parents: ReadonlyMap<string, string | undefined>,
  direction: Direction,
): Parts {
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
  diagram: Parts,
  parents: ReadonlyMap<string, string | undefined>,
  direction: Direction,
) => arrangeAll(diagram, parents, direction);

/** The nodes that a layout of the chosen ones arranges: those with what is in them, or all when none is chosen. */
export const arranged = ({ nodes }: Parts, ids: Ids): Ids =>
  ids.size > 0 ? withContents(nodes, ids) : new Set(nodes.map(({ id }) => id));

/** Arranges the chosen nodes anew, or all of them, where they are now. The way of their lines stays. */
export function tidied<Some extends Parts>(canvas: Some, ids: Ids): Some {
  const all = arranged(canvas, ids);
  const some: Parts = {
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
    ...canvas,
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
