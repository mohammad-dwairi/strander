import {
  createContext,
  type ReactNode,
  use,
  useDeferredValue,
  useMemo,
} from "react";
import { Sequence } from "./Sequence";
import { DiagramError, isGraph, isSequence } from "./source";
import { Undrawn } from "./Undrawn";

/** Draws a diagram of shapes and lines that is written as Mermaid. A text that it cannot read throws a `DiagramError`. */
export type DrawGraph = (text: string) => ReactNode;

/** What draws the shapes and lines, which are those of a canvas. Without it a text shows them as it was written. */
export const GraphContext = createContext<DrawGraph | undefined>(undefined);

/** Whether a block of code is a diagram that is drawn in the place of its code. */
export const isDiagram = (language: unknown, text: string) =>
  language === "mermaid" && (isSequence(text) || isGraph(text));

function Graph({ text }: { readonly text: string }) {
  const draw = use(GraphContext);
  const drawn = useMemo(() => {
    try {
      return { picture: draw?.(text) };
    } catch (error) {
      if (error instanceof DiagramError) return { reason: error.message };
      throw error;
    }
  }, [draw, text]);
  return drawn.picture ?? <Undrawn text={text} reason={drawn.reason} />;
}

/** A diagram in a text, which is written there as Mermaid. */
export function Diagram({ text }: { readonly text: string }) {
  // Typing goes before drawing, and so does the text around it: each one is drawn by itself, so many never hold the window.
  const drawn = useDeferredValue(text, "");
  if (!drawn) return null;
  return isSequence(drawn) ? <Sequence text={drawn} /> : <Graph text={drawn} />;
}
