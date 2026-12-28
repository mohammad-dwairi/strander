import {
  DiagramError,
  graphs,
  linesOf,
  type TextLine,
  withoutFence,
} from "../../../components/diagram/source";
import type { Parts } from "../boardState";
import { type Most, onCanvas } from "./diagram";
import { readClasses } from "./classes";
import { readEntities } from "./entities";
import { readFlowchart } from "./flowchart";
import { readStates } from "./states";

/** The longest text of a diagram, and the longest line in it. */
export const MOST_SOURCE = 100_000;
const MOST_LINE = 2_000;

const kinds: readonly (readonly [
  RegExp,
  (header: string, lines: readonly TextLine[], most: Most) => Parts,
])[] = [
  [graphs.flowchart, readFlowchart],
  [graphs.classes, readClasses],
  [graphs.entities, readEntities],
  [graphs.states, readStates],
];

/** Reads a diagram that is written as Mermaid, and lays it out. A text that is none throws a `DiagramError`. */
export function readDiagram(text: string, most = onCanvas): Parts {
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
    most,
  );
}
