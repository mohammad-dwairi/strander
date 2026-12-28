import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { LineEnd } from "../../ipc/types/LineEnd";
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

/** Where a line meets the side of a box: in its middle, or so far to the right of it or below it. */
export function pointOn(
  { x, y, width, height }: Box,
  side: Side,
  shift = 0,
): Point {
  switch (side) {
    case "top":
      return { x: x + width / 2 + shift, y };
    case "right":
      return { x: x + width, y: y + height / 2 + shift };
    case "bottom":
      return { x: x + width / 2 + shift, y: y + height };
    case "left":
      return { x, y: y + height / 2 + shift };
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

/** How far a line keeps from its node, so that what is drawn at its end just meets the side. */
const gaps: Partial<Record<LineEnd, number>> = {
  arrow: 7,
  triangle: 14,
  diamond: 18,
  hollowDiamond: 18,
};

/** Where a line meets a node, and what is drawn there. */
export interface EndAt {
  readonly point: Point;
  readonly side: Side;
  readonly end: LineEnd;
}

export interface Curve {
  /** The path of an SVG. */
  readonly path: string;
  readonly middle: Point;
}

/** A point that is so far out of a side, and so far along it. */
const outOf = (
  { point, side }: Pick<EndAt, "point" | "side">,
  by: number,
  across = 0,
): Point => ({
  x: point.x + away[side].x * by + away[side].y * across,
  y: point.y + away[side].y * by + away[side].x * across,
});

const halfway = (one: Point, other: Point): Point => ({
  x: (one.x + other.x) / 2,
  y: (one.y + other.y) / 2,
});

const at = ({ x, y }: Point) => `${x},${y}`;

/** How far the two feet of a line are apart that leads back to the side it leaves. */
const LOOP = 28;

/** How far each end of a line is moved along its side, off the middle, so that it keeps off the ends of others. */
export interface Shift {
  readonly from: number;
  readonly to: number;
}

/** The two ends of a line between two boxes. */
export function endsOf(
  { fromSide, fromEnd, toSide, toEnd, fromNode, toNode }: CanvasEdge,
  fromBox: Box,
  toBox: Box,
  shift: Shift = { from: 0, to: 0 },
): { readonly from: EndAt; readonly to: EndAt } {
  const from = {
    point: pointOn(fromBox, fromSide, shift.from),
    side: fromSide,
    end: fromEnd,
  };
  const to = {
    point: pointOn(toBox, toSide, shift.to),
    side: toSide,
    end: toEnd,
  };
  if (fromNode !== toNode || fromSide !== toSide) return { from, to };
  return {
    from: { ...from, point: outOf(from, 0, -LOOP / 2) },
    to: { ...to, point: outOf(to, 0, LOOP / 2) },
  };
}

/** Whether a line goes to the left of one of its ends, or up from it where it leaves at the side. */
export function goesBack(
  ends: { readonly from: EndAt; readonly to: EndAt },
  bends: readonly Point[],
  end: "from" | "to",
) {
  const { point, side } = ends[end];
  const other = ends[end === "from" ? "to" : "from"].point;
  const next = bends.at(end === "from" ? 0 : -1) ?? other;
  return side === "top" || side === "bottom"
    ? next.x < point.x
    : next.y < point.y;
}

const NO_SHIFT: Shift = { from: 0, to: 0 };

/**
 * How the ends of lines are moved that meet a class or a table on one side, by the id of the line. There each end says
 * something, so none may lie on another, in the order in which they come. Lines of inheritance meet in one point, as UML
 * draws them.
 */
export function shiftsOf({
  nodes,
  edges,
}: Pick<Canvas, "nodes" | "edges">): ReadonlyMap<string, Shift> {
  const boxes = new Map(nodes.map((node) => [node.id, node]));
  const sides = new Map<
    string,
    { edge: CanvasEdge; end: keyof Shift; toward: number; sign: string }[]
  >();
  for (const edge of edges)
    for (const end of ["from", "to"] as const) {
      const isFrom = end === "from";
      const box = boxes.get(isFrom ? edge.fromNode : edge.toNode);
      const other = boxes.get(isFrom ? edge.toNode : edge.fromNode);
      if (box?.type !== "shape" || !other || other === box) continue;
      if (box.shape !== "class" && box.shape !== "entity") continue;
      const side = isFrom ? edge.fromSide : edge.toSide;
      const next = edge.bends.at(isFrom ? 0 : -1) ?? middleOf(other);
      const key = `${box.id} ${side}`;
      const sign = isFrom ? edge.fromEnd : edge.toEnd;
      sides.set(key, [
        ...(sides.get(key) ?? []),
        {
          edge,
          end,
          toward: side === "top" || side === "bottom" ? next.x : next.y,
          sign: sign === "triangle" ? sign : `${edge.id} ${end}`,
        },
      ]);
    }
  const shifts = new Map<string, Shift>();
  for (const [key, ends] of sides) {
    const places = new Map<string, number[]>();
    for (const { sign, toward } of ends)
      places.set(sign, [...(places.get(sign) ?? []), toward]);
    if (places.size < 2) continue;
    const mean = (of: number[]) =>
      of.reduce((sum, one) => sum + one, 0) / of.length;
    const order = [...places]
      .toSorted(([, one], [, other]) => mean(one) - mean(other))
      .map(([sign]) => sign);
    const [id, side] = key.split(" ");
    const { width, height } = boxes.get(id)!;
    const room = side === "top" || side === "bottom" ? width : height;
    const step = Math.min(48, room / (order.length + 0.5));
    for (const { edge, end, sign } of ends)
      shifts.set(edge.id, {
        ...(shifts.get(edge.id) ?? NO_SHIFT),
        [end]: (order.indexOf(sign) - (order.length - 1) / 2) * step,
      });
  }
  return shifts;
}

/** A line that leaves one side and reaches the other straight, and bends softly between them and at each of its bends. */
export function curveBetween(
  from: EndAt,
  to: EndAt,
  bends: readonly Point[] = [],
): Curve {
  const a = outOf(from, gaps[from.end] ?? 0);
  const d = outOf(to, gaps[to.end] ?? 0);
  if (bends.length > 0) {
    // It goes one way at every bend, so that it is straight beside the nodes it passes. One that leaves a side and comes
    // back to the same side goes along it.
    const isAlong = from.side === to.side;
    const isUpright = (away[from.side].x === 0) !== isAlong;
    const points = [a, ...bends, d];
    const path = points.slice(1).map((next, index) => {
      const last = points[index];
      const { x, y } = halfway(last, next);
      const reach = Math.max(
        24,
        0.7 *
          (isUpright ? Math.abs(next.x - last.x) : Math.abs(next.y - last.y)),
      );
      const one =
        isAlong && index === 0
          ? outOf({ ...from, point: a }, reach)
          : isUpright
            ? { x: last.x, y }
            : { x, y: last.y };
      const other =
        isAlong && index === bends.length
          ? outOf({ ...to, point: d }, reach)
          : isUpright
            ? { x: next.x, y }
            : { x, y: next.y };
      return ` C${at(one)} ${at(other)} ${at(next)}`;
    });
    const half = (bends.length - 1) / 2;
    return {
      path: `M${at(a)}${path.join("")}`,
      middle: halfway(bends[Math.floor(half)], bends[Math.ceil(half)]),
    };
  }
  const far = distance(from.point, to.point);
  const isLoop = from.side === to.side && far <= LOOP;
  // One that comes back on the side it leaves keeps near to it.
  const most = from.side === to.side ? 48 : 160;
  const reach = isLoop ? 56 : Math.min(most, Math.max(24, far / 2));
  const b = outOf(from, reach);
  const c = outOf(to, reach);
  return {
    path: `M${at(a)} C${at(b)} ${at(c)} ${at(d)}`,
    middle: {
      x: (a.x + 3 * b.x + 3 * c.x + d.x) / 8,
      y: (a.y + 3 * b.y + 3 * c.y + d.y) / 8,
    },
  };
}

export interface Head {
  readonly path: string;
  /** Whether it is full, or covers the line below it, or is of lines alone. */
  readonly look: "full" | "hollow" | "lines";
}

/** What is drawn at an end of a line, with its point on the side. */
export function headsAt(place: EndAt): readonly Head[] {
  const to = (by: number, across: number) => at(outOf(place, by, across));
  const diamond = `M${to(0, 0)} L${to(9, 5.5)} L${to(18, 0)} L${to(9, -5.5)} Z`;
  const feet = `M${to(0, 8)} L${to(13, 0)} L${to(0, -8)}`;
  const bar = (by: number) => `M${to(by, 7)} L${to(by, -7)}`;
  const ring = (by: number): Head => ({
    path: `M${to(by, 0)} A4.5,4.5 0 1 1 ${to(by + 9, 0)} A4.5,4.5 0 1 1 ${to(by, 0)} Z`,
    look: "hollow",
  });
  switch (place.end) {
    case "none":
      return [];
    case "arrow":
      return [
        {
          path: `M${to(0, 0)} L${to(9, 4.5)} L${to(9, -4.5)} Z`,
          look: "full",
        },
      ];
    case "open":
      return [
        { path: `M${to(10, 6)} L${to(0, 0)} L${to(10, -6)}`, look: "lines" },
      ];
    case "triangle":
      return [
        {
          path: `M${to(0, 0)} L${to(14, 8)} L${to(14, -8)} Z`,
          look: "hollow",
        },
      ];
    case "diamond":
      return [{ path: diamond, look: "full" }];
    case "hollowDiamond":
      return [{ path: diamond, look: "hollow" }];
    case "one":
      return [{ path: `${bar(8)} ${bar(13)}`, look: "lines" }];
    case "zeroOrOne":
      return [{ path: bar(8), look: "lines" }, ring(11)];
    case "oneOrMore":
      return [{ path: `${feet} ${bar(17)}`, look: "lines" }];
    case "zeroOrMore":
      return [{ path: feet, look: "lines" }, ring(13)];
  }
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
