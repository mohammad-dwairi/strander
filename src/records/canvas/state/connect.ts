import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import type { Shape } from "../../../ipc/types/shape";
import type { Side } from "../../../ipc/types/side";
import { nearestSides } from "../geometry";

export const lineBetween = (
  id: string,
  [fromNode, fromSide]: readonly [string, Side],
  [toNode, toSide]: readonly [string, Side],
): CanvasEdge => ({
  id,
  fromNode,
  fromSide,
  fromEnd: "none",
  toNode,
  toSide,
  toEnd: "arrow",
  colour: null,
  label: "",
  style: "solid",
  fromLabel: "",
  toLabel: "",
  bends: [],
});

/** What a new line between two nodes says first: a reference between two tables, and an association between classes. */
export function usualEnds(
  from?: CanvasNode,
  to?: CanvasNode,
): Pick<CanvasEdge, "fromEnd" | "toEnd"> {
  const are = (shape: Shape) =>
    [from, to].every((node) => node?.type === "shape" && node.shape === shape);
  if (are("entity")) return { fromEnd: "one", toEnd: "zeroOrMore" };
  return { fromEnd: "none", toEnd: are("class") ? "open" : "arrow" };
}

/** Joins two nodes on their nearest sides. */
export function connect(
  canvas: Canvas,
  id: string,
  from: CanvasNode,
  to: CanvasNode,
): Canvas {
  const [fromSide, toSide] = nearestSides(from, to);
  const line = lineBetween(id, [from.id, fromSide], [to.id, toSide]);
  return {
    ...canvas,
    edges: [...canvas.edges, { ...line, ...usualEnds(from, to) }],
  };
}
