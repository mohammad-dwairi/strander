import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import { type Box, isWithin } from "../geometry";
import { fitted } from "../shapes";
import { isGroup, placed } from "./new-node";
import type { Ids } from "./parts";

/** The nodes that move together: the chosen ones, and what lies wholly in a chosen group. */
export function withContents(nodes: readonly CanvasNode[], ids: Ids): Ids {
  const groups = nodes.filter((node) => isGroup(node) && ids.has(node.id));
  const inside = nodes.filter((node) =>
    groups.some((group) => group !== node && isWithin(node, group)),
  );
  return new Set([...ids, ...inside.map(({ id }) => id)]);
}

export const change = (
  canvas: Canvas,
  id: string,
  to: (node: CanvasNode) => CanvasNode,
): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) => (node.id === id ? to(node) : node)),
});

export const changeEdge = (
  canvas: Canvas,
  id: string,
  part: Partial<CanvasEdge>,
): Canvas => ({
  ...canvas,
  edges: canvas.edges.map((edge) =>
    edge.id === id ? { ...edge, ...part } : edge,
  ),
});

/** Gives a node another place and size. */
export const putNode = (canvas: Canvas, id: string, box: Partial<Box>) =>
  change(canvas, id, (node) => placed(node, box));

/** Makes a shape large enough for what is written on it. */
export const grown = (node: CanvasNode): CanvasNode => {
  if (node.type !== "shape") return node;
  const least = fitted(node);
  const width = Math.max(node.width, least.width);
  const height = Math.max(node.height, least.height);
  // It grows around its middle, so that the lines that meet it there stay straight.
  return placed(node, {
    x: node.x - (width - node.width) / 2,
    width,
    height,
  });
};

/** Puts nodes above all the others, in the order they have. */
export const toFront = (canvas: Canvas, ids: Ids): Canvas => ({
  ...canvas,
  nodes: [
    ...canvas.nodes.filter(({ id }) => !ids.has(id)),
    ...canvas.nodes.filter(({ id }) => ids.has(id)),
  ],
});

/** Takes away nodes and lines, with every line that led to one of the nodes. */
export const remove = (canvas: Canvas, ids: Ids): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.filter(({ id }) => !ids.has(id)),
  edges: canvas.edges.filter(
    ({ id, fromNode, toNode }) =>
      !ids.has(id) && !ids.has(fromNode) && !ids.has(toNode),
  ),
});
