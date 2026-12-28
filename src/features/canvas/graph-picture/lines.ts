import { LINE, linesIn, widthOf } from "../../../components/diagram-text";
import {
  type Box,
  curveBetween,
  type EndAt,
  endsOf,
  goesBack,
  type Parts,
  type Point,
  type shiftsOf,
} from "../../../records/canvas";
import { BASE } from "./words-of-shape";

/** Where the words beside an end of a line stand, off its node and off the line. */
function besideEnd({ point, side }: EndAt, isBack: boolean) {
  const isUpright = side === "top" || side === "bottom";
  const isLeft = isUpright ? !isBack : side === "left";
  const isAbove = isUpright ? side === "top" : !isBack;
  return {
    x: point.x + (isLeft ? -10 : 10),
    y: point.y + (isAbove ? -10 : BASE + 6),
    anchor: isLeft ? ("end" as const) : ("start" as const),
  };
}

/** The room that words take which stand at a point. */
export function boxOfWords(
  lines: readonly string[],
  { x, y }: Point,
  anchor: "start" | "middle" | "end",
): Box {
  const width = Math.max(...lines.map(widthOf));
  const by = { start: 0, middle: width / 2, end: width }[anchor];
  return { x: x - by, y: y - BASE, width, height: lines.length * LINE };
}

/** What is drawn of a line, and the room that it takes. */
export function lineOf(
  edge: Parts["edges"][number],
  boxes: ReadonlyMap<string, Box>,
  shifts: ReturnType<typeof shiftsOf>,
) {
  const ends = endsOf(
    edge,
    boxes.get(edge.fromNode)!,
    boxes.get(edge.toNode)!,
    shifts.get(edge.id),
  );
  const { middle } = curveBetween(ends.from, ends.to, edge.bends);
  const lines = edge.label ? linesIn(edge.label, 200) : [];
  const label = lines.length > 0 && {
    lines,
    x: middle.x,
    y: middle.y - (lines.length * LINE) / 2 + BASE,
  };
  const beside = (["from", "to"] as const).flatMap((end) => {
    const words = end === "from" ? edge.fromLabel : edge.toLabel;
    return words
      ? {
          lines: [words],
          ...besideEnd(ends[end], goesBack(ends, edge.bends, end)),
        }
      : [];
  });
  const around = [middle, ...edge.bends].map(({ x, y }): Box => ({
    x: x - 4,
    y: y - 4,
    width: 8,
    height: 8,
  }));
  return {
    edge,
    ends,
    label,
    beside,
    room: [
      ...around,
      ...(label ? [boxOfWords(label.lines, label, "middle")] : []),
      ...beside.map((words) => boxOfWords(words.lines, words, words.anchor)),
    ],
  };
}

/** What a diagram shows, in words. */
export function nameOf({ nodes }: Parts) {
  const names = nodes.flatMap((node) =>
    node.type === "shape" && node.name ? node.name.replace(/\s+/g, " ") : [],
  );
  const more = names.length - 20;
  return `Diagram of ${names.slice(0, 20).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}
