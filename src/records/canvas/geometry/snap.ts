import { type Box, toGrid } from "./box";

/** A line across the board that shows what something is in line with. */
export interface Guide {
  readonly axis: "x" | "y";
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

export type Axis = Guide["axis"];

export const startOf = (box: Box, axis: Axis) => box[axis];

export const sizeOf = (box: Box, axis: Axis) =>
  axis === "x" ? box.width : box.height;

/** The start, the middle and the end of a box along an axis. */
const linesOf = (box: Box, axis: Axis) =>
  [0, 0.5, 1].map((part) => startOf(box, axis) + sizeOf(box, axis) * part);

export function guideFor(
  box: Box,
  others: readonly Box[],
  axis: Axis,
  at: number,
) {
  const across = axis === "x" ? "y" : "x";
  const inLine = others.filter((other) =>
    linesOf(other, axis).some((line) => Math.abs(line - at) < 0.01),
  );
  const ends = [box, ...inLine].flatMap((box) => [
    startOf(box, across),
    startOf(box, across) + sizeOf(box, across),
  ]);
  return { axis, at, from: Math.min(...ends), to: Math.max(...ends) };
}

/** The nearest pair of lines, when it is nearer than `reach`. */
export function nearestLine(
  own: readonly number[],
  others: readonly Box[],
  axis: Axis,
  reach: number,
) {
  let best: { by: number; at: number } | undefined;
  for (const other of others)
    for (const at of linesOf(other, axis))
      for (const line of own) {
        const by = at - line;
        const far = Math.abs(by);
        if (best ? far < Math.abs(best.by) : far <= reach) best = { by, at };
      }
  return best;
}

export interface Snapped {
  readonly box: Box;
  readonly guides: readonly Guide[];
}

/** Puts a box that is moved in line with the others that are near, or else onto the grid. */
export function snapMoved(
  box: Box,
  others: readonly Box[],
  reach: number,
): Snapped {
  const guides: { axis: Axis; at: number }[] = [];
  const by = (axis: Axis) => {
    const line = nearestLine(linesOf(box, axis), others, axis, reach);
    if (!line) return toGrid(startOf(box, axis)) - startOf(box, axis);
    guides.push({ axis, at: line.at });
    return line.by;
  };
  const snapped = { ...box, x: box.x + by("x"), y: box.y + by("y") };
  return {
    box: snapped,
    guides: guides.map(({ axis, at }) => guideFor(snapped, others, axis, at)),
  };
}
