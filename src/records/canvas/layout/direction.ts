import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { Side } from "../../../ipc/types/side";

/** Which way a diagram goes: down, up, right or left. */
export type Direction = "TB" | "BT" | "LR" | "RL";

/** The side that a line leaves on its way, and the one it arrives at. */
export const flow: Record<Direction, readonly [Side, Side]> = {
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
