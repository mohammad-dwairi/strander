import {
  DiagramError,
  linesOf,
  type TextLine,
  withoutFence,
} from "../../../components/diagram/source";
import type { Canvas } from "../../../ipc/types/Canvas";
import { readClasses } from "./classes";
import { readEntities } from "./entities";
import { readFlowchart } from "./flowchart";
import { readStates } from "./states";

/** The longest text of a diagram, and the longest line in it. */
export const MOST_SOURCE = 100_000;
const MOST_LINE = 2_000;

const kinds: readonly (readonly [
  RegExp,
  (header: string, lines: readonly TextLine[]) => Canvas,
])[] = [
  [/^(flowchart|graph)(-elk)?(\s|;|$)/, readFlowchart],
  [/^classDiagram(-v2)?$/, readClasses],
  [/^erDiagram$/, readEntities],
  [/^stateDiagram(-v2)?$/, readStates],
];

/** Whether a text begins as a diagram that can be drawn as shapes. */
export function isDiagram(text: string) {
  const [header] = linesOf(withoutFence(text.slice(0, 5_000)));
  return header !== undefined && kinds.some(([kind]) => kind.test(header.text));
}

/** Reads a diagram that is written as Mermaid, and lays it out. A text that is none throws a `DiagramError`. */
export function readDiagram(text: string): Canvas {
  const source = withoutFence(text).replace(/\r\n?/g, "\n");
  if (source.length > MOST_SOURCE)
    throw new DiagramError(1, "this text is too long for one diagram.");
  const [header, ...lines] = linesOf(source);
  const long = lines.find(({ text }) => text.length > MOST_LINE);
  if (long) throw new DiagramError(long.number, "this line is too long.");
  const [, read] =
    kinds.find(([kind]) => header && kind.test(header.text)) ?? [];
  if (!read)
    throw new DiagramError(
      header?.number ?? 1,
      "a diagram begins with “flowchart”, “classDiagram”, “erDiagram”, “stateDiagram-v2” or “sequenceDiagram”.",
    );
  // What follows the header on its own line belongs to the diagram.
  const [head, ...rest] = header.text.split(";");
  const same = rest.join(";").trim();
  return read(
    head.trim(),
    same ? [{ number: header.number, text: same }, ...lines] : lines,
  );
}
