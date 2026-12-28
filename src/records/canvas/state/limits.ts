import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import type { Parts } from "./parts";

/** The most that a canvas holds. The core refuses more. */
export const MOST_NODES = 500;

export const MOST_EDGES = 1000;

export const MOST_TEXT = 200_000;

/** How far from the middle of the board anything can be. */
export const FARTHEST = 1_000_000;

/** How much is written on a node. */
export function lengthOf(node: CanvasNode) {
  switch (node.type) {
    case "text":
    case "page":
      return node.text.length;
    case "group":
      return node.label.length;
    case "item":
      return 0;
    case "shape":
      return [node.name, node.stereotype, ...node.fields, ...node.methods].join(
        "",
      ).length;
  }
}

/** Every text of a canvas, to be counted against the most of it. */
export const textLength = ({ nodes, edges }: Parts) =>
  nodes.reduce(
    (sum, node) => sum + lengthOf(node),
    edges.reduce(
      (sum, { label, fromLabel, toLabel }) =>
        sum + label.length + fromLabel.length + toLabel.length,
      0,
    ),
  );

export const hasRoomFor = (canvas: Canvas, some: Parts) =>
  canvas.nodes.length + some.nodes.length <= MOST_NODES &&
  canvas.edges.length + some.edges.length <= MOST_EDGES &&
  textLength(canvas) + textLength(some) <= MOST_TEXT;
