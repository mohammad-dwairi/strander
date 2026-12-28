import { readDiagram } from "../../../records/canvas";
import { GraphPicture } from "./graph-picture";
import { inText } from "./words-of-shape";

/** Reads a diagram that is written in a text as Mermaid, and draws it. */
export function drawGraph(text: string) {
  return <GraphPicture parts={readDiagram(text, inText)} />;
}
