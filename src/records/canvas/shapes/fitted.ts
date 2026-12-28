import { LINE, widthOf, wrapped } from "../../../components/diagram-text";
import type { Shape } from "../../../ipc/types/shape";
import type { ShapeNode } from "../../../ipc/types/shape-node";
import { hasRows } from "./shapes";

export const MOST_NAME = 500;

export const MOST_ROWS = 50;

export const MOST_ROW = 200;

/** The room that a shape needs around its name: what is left at its sides, and above and below. */
const margins: Partial<Record<Shape, readonly [number, number]>> = {
  terminal: [28, 12],
  data: [36, 14],
  database: [20, 22],
  component: [26, 16],
  note: [18, 14],
  state: [22, 12],
};

/** The least width and height that the core takes for anything on a canvas. */
export const LEAST = 20;

/** Even sizes, so that the middle of each side is on a whole number. */
const even = (value: number) => Math.ceil(value / 2) * 2;

const size = (width: number, height: number) => ({
  width: even(width),
  height: even(height),
});

type Words = Pick<
  ShapeNode,
  "shape" | "name" | "stereotype" | "fields" | "methods"
>;

/** The size that a shape needs to show all that is written on it. */
export function fitted({ shape, name, stereotype, fields, methods }: Words) {
  if (shape === "start" || shape === "end") return size(28, 28);
  if (shape === "fork") return size(120, LEAST);
  if (hasRows(shape)) {
    const rows = [...fields, ...methods];
    const widest = Math.max(
      widthOf(name) * 1.08,
      stereotype ? widthOf(`«${stereotype}»`) : 0,
      ...rows.map(widthOf),
    );
    const part = (count: number) => (count > 0 ? count * LINE + 15 : 0);
    const head = (stereotype ? 2 : 1) * LINE + 17;
    return size(
      Math.min(520, Math.max(150, widest + 30)),
      Math.max(60, head + part(fields.length) + part(methods.length)),
    );
  }
  const text = wrapped(name || " ", shape === "note" ? 220 : 190);
  if (shape === "actor")
    return size(Math.max(60, text.width + 8), 64 + text.height);
  if (shape === "decision") {
    // The words stand in the middle of a diamond, whose corners are empty.
    const width = Math.max(120, text.width * 1.35 + text.height * 1.6);
    return size(width, Math.max(72, text.height * 2 + text.width * 0.2));
  }
  if (shape === "circle") {
    const across = Math.max(44, Math.hypot(text.width, text.height) + 14);
    return size(across, across);
  }
  if (shape === "useCase")
    return size(
      Math.max(120, text.width * 1.3 + 30),
      Math.max(56, text.height * 1.4 + 22),
    );
  const [side, above] = margins[shape] ?? [20, 12];
  return size(
    Math.max(shape === "note" ? 80 : 100, text.width + 2 * side),
    Math.max(44, text.height + 2 * above),
  );
}
