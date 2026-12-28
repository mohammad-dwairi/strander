import { LINE } from "../../diagram-text";

/** Lines of words of which the first stands at `y`. */
export function Words({
  lines,
  x,
  y,
  anchor = "middle",
}: {
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly anchor?: "start" | "middle" | "end";
}) {
  return (
    <text textAnchor={anchor}>
      {lines.map((line, index) => (
        <tspan key={index} x={x} y={y + index * LINE}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
