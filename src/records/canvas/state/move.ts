import type { Bend } from "../../../ipc/types/bend";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { Point } from "../geometry";
import { place, placed } from "./new-node";
import type { Ids, Parts } from "./parts";

export const shifted = (bends: readonly Bend[], by: Point): Bend[] =>
  bends.map(({ x, y }) => ({ x: place(x + by.x), y: place(y + by.y) }));

/** A line of which one end moves away is not led around other nodes any more: that way was for where it was. */
const follow = (edge: CanvasEdge, ids: Ids, by: Point): CanvasEdge => {
  const ends = [edge.fromNode, edge.toNode].filter((id) => ids.has(id));
  if (edge.bends.length === 0 || ends.length === 0) return edge;
  return {
    ...edge,
    bends: ends.length === 2 ? shifted(edge.bends, by) : [],
  };
};

export const move = <Some extends Parts>(
  canvas: Some,
  ids: Ids,
  by: Point,
): Some => ({
  ...canvas,
  edges: canvas.edges.map((edge) => follow(edge, ids, by)),
  nodes: canvas.nodes.map((node) =>
    ids.has(node.id)
      ? placed(node, { x: node.x + by.x, y: node.y + by.y })
      : node,
  ),
});
