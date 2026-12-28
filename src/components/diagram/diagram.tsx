import { useDeferredValue } from "react";
import { isSequence } from "../diagram-text";
import { Graph } from "./graph";
import { Sequence } from "./sequence";

/** A diagram in a text, which is written there as Mermaid. */
export function Diagram({ text }: { readonly text: string }) {
  // Typing goes before drawing, and so does the text around it: each one is drawn by itself, so many never hold the window.
  const drawn = useDeferredValue(text, "");
  if (!drawn) return null;
  return isSequence(drawn) ? <Sequence text={drawn} /> : <Graph text={drawn} />;
}
