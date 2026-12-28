import { Words } from "../../../components/diagram";
import { LINE, linesIn } from "../../../components/diagram-text";
import type { ShapeNode } from "../../../ipc/types/shape-node";
import { BASE } from "./words-of-shape";

/** The words on a shape without rows, where the canvas has them. */
export function Name({ node }: { readonly node: ShapeNode }) {
  const { shape, name, width, height } = node;
  const isNote = shape === "note";
  const lines = linesIn(name, isNote ? 220 : 190);
  const high = lines.length * LINE;
  const top =
    shape === "actor"
      ? height - high
      : (height - high) / 2 + (shape === "database" ? 4 : 0);
  return (
    <Words
      lines={lines}
      x={isNote ? 18 : width / 2}
      y={top + BASE}
      anchor={isNote ? "start" : "middle"}
    />
  );
}
