import type { Side } from "../../ipc/types/Side";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** The distance between two dots of the board, which everything falls onto. */
export const GRID = 20;
export const sides: readonly Side[] = ["top", "right", "bottom", "left"];

export const toGrid = (value: number) => Math.round(value / GRID) * GRID;

export const middleOf = ({ x, y, width, height }: Box): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

/** The smallest box around all of them, or nothing around none. */
export function boundsOf(boxes: readonly Box[]): Box | undefined {
  if (boxes.length === 0) return undefined;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** The box between two corners, whichever these are. */
export const boxBetween = (one: Point, other: Point): Box => ({
  x: Math.min(one.x, other.x),
  y: Math.min(one.y, other.y),
  width: Math.abs(one.x - other.x),
  height: Math.abs(one.y - other.y),
});

export const isWithin = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

export const doTouch = (one: Box, other: Box) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;

/** Where a line meets the side of a box. */
export function pointOn({ x, y, width, height }: Box, side: Side): Point {
  switch (side) {
    case "top":
      return { x: x + width / 2, y };
    case "right":
      return { x: x + width, y: y + height / 2 };
    case "bottom":
      return { x: x + width / 2, y: y + height };
    case "left":
      return { x, y: y + height / 2 };
  }
}

export const opposite = (side: Side): Side =>
  sides[(sides.indexOf(side) + 2) % 4];

const distance = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.y - other.y);

/** The side of a box whose middle is nearest to a point. */
export const nearestSide = (box: Box, point: Point) =>
  sides.reduce((one, other) =>
    distance(pointOn(box, other), point) < distance(pointOn(box, one), point)
      ? other
      : one,
  );

/** The two sides that a line between two boxes is shortest on. */
export function nearestSides(from: Box, to: Box): readonly [Side, Side] {
  const pairs = sides.flatMap((one) => sides.map((other) => [one, other]));
  const length = ([one, other]: readonly Side[]) =>
    distance(pointOn(from, one), pointOn(to, other));
  const [one, other] = pairs.reduce((best, pair) =>
    length(pair) < length(best) ? pair : best,
  );
  return [one, other];
}

const away: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** How far a line keeps from its node where an arrow is drawn, so that its point just meets the side. */
const HEAD = 7;

export interface Curve {
  /** The path of an SVG. */
  readonly path: string;
  readonly middle: Point;
}

/** A line that leaves one side and reaches the other straight, and bends softly between them. */
export function curveBetween(
  from: Point,
  fromSide: Side,
  to: Point,
  toSide: Side,
  heads: { readonly from: boolean; readonly to: boolean },
): Curve {
  const reach = Math.min(160, Math.max(24, distance(from, to) / 2));
  const out = (point: Point, side: Side, by: number) => ({
    x: point.x + away[side].x * by,
    y: point.y + away[side].y * by,
  });
  const a = out(from, fromSide, heads.from ? HEAD : 0);
  const b = out(from, fromSide, reach);
  const c = out(to, toSide, reach);
  const d = out(to, toSide, heads.to ? HEAD : 0);
  const at = ({ x, y }: Point) => `${x},${y}`;
  return {
    path: `M${at(a)} C${at(b)} ${at(c)} ${at(d)}`,
    middle: {
      x: (a.x + 3 * b.x + 3 * c.x + d.x) / 8,
      y: (a.y + 3 * b.y + 3 * c.y + d.y) / 8,
    },
  };
}

/** The point of an arrow that meets a side. */
export function headAt({ x, y }: Point, side: Side) {
  const { x: outX, y: outY } = away[side];
  const corner = (across: number) =>
    `${x + outX * 9 + outY * across},${y + outY * 9 + outX * across}`;
  return `M${x},${y} L${corner(4.5)} L${corner(-4.5)} Z`;
}

/** A line across the board that shows what something is in line with. */
export interface Guide {
  readonly axis: "x" | "y";
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

type Axis = Guide["axis"];

const startOf = (box: Box, axis: Axis) => box[axis];
const sizeOf = (box: Box, axis: Axis) =>
  axis === "x" ? box.width : box.height;
/** The start, the middle and the end of a box along an axis. */
const linesOf = (box: Box, axis: Axis) =>
  [0, 0.5, 1].map((part) => startOf(box, axis) + sizeOf(box, axis) * part);

function guideFor(box: Box, others: readonly Box[], axis: Axis, at: number) {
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
function nearestLine(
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
