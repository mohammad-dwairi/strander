import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasColour } from "../../../ipc/types/canvas-colour";
import type { Paper } from "../../../ipc/types/paper";
import type { Ids } from "./parts";

/** Gives nodes and lines a colour, or takes it away. */
export const colour = (
  canvas: Canvas,
  ids: Ids,
  colour: CanvasColour | null,
): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) =>
    ids.has(node.id) ? { ...node, colour } : node,
  ),
  edges: canvas.edges.map((edge) =>
    ids.has(edge.id) ? { ...edge, colour } : edge,
  ),
});

/** Lays the text of the chosen pages on another paper. */
export const onPaper = (canvas: Canvas, ids: Ids, paper: Paper): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) =>
    node.type === "page" && ids.has(node.id) ? { ...node, paper } : node,
  ),
});

/** The colour that all of them have, null for none, or nothing when they differ. */
export function colourOf({ nodes, edges }: Canvas, ids: Ids) {
  const colours = new Set(
    [...nodes, ...edges]
      .filter(({ id }) => ids.has(id))
      .map(({ colour }) => colour),
  );
  return colours.size === 1 ? [...colours][0] : undefined;
}
