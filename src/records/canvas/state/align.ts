import type { Canvas } from "../../../ipc/types/canvas";
import { boundsOf, GRID, type Point } from "../geometry";
import { withContents } from "./change-nodes";
import { move } from "./move";
import type { Ids } from "./parts";

export type Alignment =
  "left" | "centre" | "right" | "top" | "middle" | "bottom" | "row" | "column";

/** Puts nodes in line with an edge or the middle of all of them, or one after another with the same room between. */
export function align(canvas: Canvas, ids: Ids, alignment: Alignment): Canvas {
  const chosen = canvas.nodes.filter(({ id }) => ids.has(id));
  const all = boundsOf(chosen);
  if (!all) return canvas;
  const to = new Map<string, Point>();
  if (alignment === "row" || alignment === "column") {
    const [axis, size] =
      alignment === "row"
        ? (["x", "width"] as const)
        : (["y", "height"] as const);
    const across = axis === "x" ? "y" : "x";
    let next = all[axis];
    for (const node of chosen.toSorted((a, b) => a[axis] - b[axis])) {
      to.set(node.id, { x: 0, y: 0, [axis]: next, [across]: all[across] });
      next += node[size] + 2 * GRID;
    }
  } else
    for (const { id, x, y, width, height } of chosen)
      to.set(
        id,
        {
          left: { x: all.x, y },
          centre: { x: all.x + (all.width - width) / 2, y },
          right: { x: all.x + all.width - width, y },
          top: { x, y: all.y },
          middle: { x, y: all.y + (all.height - height) / 2 },
          bottom: { x, y: all.y + all.height - height },
        }[alignment],
      );
  // What lies in a group goes with it.
  return chosen.reduce((canvas, node) => {
    const { x, y } = to.get(node.id)!;
    const by = { x: x - node.x, y: y - node.y };
    const inside = [...withContents(canvas.nodes, new Set([node.id]))];
    const own = inside.filter((id) => id === node.id || !ids.has(id));
    return move(canvas, new Set(own), by);
  }, canvas);
}
