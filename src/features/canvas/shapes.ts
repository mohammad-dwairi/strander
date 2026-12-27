import { LINE, widthOf, wrapped } from "../../components/diagram/textSize";
import type { Shape } from "../../ipc/types/Shape";
import type { ShapeNode } from "../../ipc/types/ShapeNode";

interface Kind {
  readonly id: Shape;
  readonly name: string;
}

/** The parts of a flowchart, which can take the place of each other. */
export const flowShapes: readonly Kind[] = [
  { id: "process", name: "Step" },
  { id: "terminal", name: "Start or end" },
  { id: "decision", name: "Decision" },
  { id: "data", name: "Input or output" },
  { id: "database", name: "Database" },
  { id: "circle", name: "Connector" },
  { id: "note", name: "Note" },
];

/** The parts of the diagrams of UML. */
export const umlShapes: readonly Kind[] = [
  { id: "class", name: "Class" },
  { id: "component", name: "Component" },
  { id: "actor", name: "Actor" },
  { id: "useCase", name: "Use case" },
  { id: "state", name: "State" },
  { id: "start", name: "Start" },
  { id: "end", name: "End" },
  { id: "fork", name: "Fork or join" },
];

export const table: Kind = { id: "entity", name: "Table" };

const names = new Map(
  [...flowShapes, ...umlShapes, table].map(({ id, name }) => [id, name]),
);
export const shapeName = (shape: Shape) => names.get(shape)!;

/** Whether a shape has rows below its name. */
export const hasRows = (shape: Shape) =>
  shape === "class" || shape === "entity";
/** Whether nothing is written on a shape, because its form says all. */
export const isBare = (shape: Shape) =>
  shape === "start" || shape === "end" || shape === "fork";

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

export interface Outline {
  /** What is filled, and its edge. */
  readonly body: string;
  /** What is drawn on it as a line alone. */
  readonly marks?: string;
}

/** The form of a shape in a box of a size, as paths of an SVG. */
export function outlineOf(shape: Shape, w: number, h: number): Outline {
  const rounded = (r: number) => {
    const c = Math.min(r, w / 2, h / 2);
    return `M${c},0H${w - c}A${c},${c} 0 0 1 ${w},${c}V${h - c}A${c},${c} 0 0 1 ${w - c},${h}H${c}A${c},${c} 0 0 1 0,${h - c}V${c}A${c},${c} 0 0 1 ${c},0Z`;
  };
  const ellipse = (inset = 0) => {
    const rx = w / 2 - inset;
    const ry = h / 2 - inset;
    return `M${inset},${h / 2}A${rx},${ry} 0 1 1 ${w - inset},${h / 2}A${rx},${ry} 0 1 1 ${inset},${h / 2}Z`;
  };
  switch (shape) {
    case "terminal":
      return { body: rounded(h) };
    case "state":
      return { body: rounded(14) };
    case "decision":
      return { body: `M${w / 2},0L${w},${h / 2}L${w / 2},${h}L0,${h / 2}Z` };
    case "data": {
      const lean = Math.min(20, w / 4);
      return { body: `M${lean},0H${w}L${w - lean},${h}H0Z` };
    }
    case "database": {
      const ry = Math.min(8, h / 4);
      return {
        body: `M0,${ry}A${w / 2},${ry} 0 0 1 ${w},${ry}V${h - ry}A${w / 2},${ry} 0 0 1 0,${h - ry}Z`,
        marks: `M0,${ry}A${w / 2},${ry} 0 0 0 ${w},${ry}`,
      };
    }
    case "circle":
    case "useCase":
    case "start":
      return { body: ellipse() };
    case "end":
      return { body: ellipse(), marks: ellipse(Math.min(w, h) * 0.22) };
    case "fork":
      return { body: rounded(3) };
    case "note": {
      const fold = Math.min(14, w / 3, h / 3);
      return {
        body: `M0,0H${w - fold}L${w},${fold}V${h}H0Z`,
        marks: `M${w - fold},0V${fold}H${w}`,
      };
    }
    case "component":
      return {
        body: rounded(6),
        // The sign of a component, in its corner.
        marks: `M${w - 20},7h12v13h-12zM${w - 23},10h6v2.5h-6zM${w - 23},14.5h6v2.5h-6z`,
      };
    case "actor": {
      const x = w / 2;
      return {
        body: `M${x - 8},10A8,8 0 1 1 ${x + 8},10A8,8 0 1 1 ${x - 8},10Z`,
        marks: `M${x},18V38M${x - 15},25H${x + 15}M${x - 13},56L${x},38L${x + 13},56`,
      };
    }
    default:
      return { body: rounded(6) };
  }
}
