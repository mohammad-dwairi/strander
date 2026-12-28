import type { Side } from "../../../ipc/types/side";
import type { Box, Point } from "./box";

export const sides: readonly Side[] = ["top", "right", "bottom", "left"];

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

export const distance = (one: Point, other: Point) =>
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
