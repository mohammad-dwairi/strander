import { type Box, type Point, toGrid } from "./box";
import {
  type Axis,
  guideFor,
  nearestLine,
  sizeOf,
  type Snapped,
  startOf,
} from "./snap";

/** Which edges of a box are dragged: -1 for the left or the top one, 1 for the right or the bottom one, 0 for none. */
export interface Handle {
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

const along = (box: Box, axis: Axis, start: number, size: number): Box =>
  axis === "x"
    ? { ...box, x: start, width: size }
    : { ...box, y: start, height: size };

/** Moves the dragged edges of a box, which stays at least as large as `least`, and snaps them as `snapMoved` does. */
export function resized(
  box: Box,
  handle: Handle,
  by: Point,
  least: Point,
  snap?: { readonly others: readonly Box[]; readonly reach: number },
): Snapped {
  let next = box;
  const guides: { axis: Axis; at: number }[] = [];
  for (const axis of ["x", "y"] as const) {
    const edge = handle[axis];
    if (edge === 0) continue;
    const start = startOf(box, axis);
    const end = start + sizeOf(box, axis);
    let to = (edge < 0 ? start : end) + by[axis];
    const line = snap && nearestLine([to], snap.others, axis, snap.reach);
    if (line) guides.push({ axis, at: (to = line.at) });
    else if (snap) to = toGrid(to);
    next =
      edge < 0
        ? along(
            next,
            axis,
            Math.min(to, end - least[axis]),
            Math.max(end - to, least[axis]),
          )
        : along(next, axis, start, Math.max(to - start, least[axis]));
  }
  return {
    box: next,
    guides: guides.map(({ axis, at }) =>
      guideFor(next, snap?.others ?? [], axis, at),
    ),
  };
}
