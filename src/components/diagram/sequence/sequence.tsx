import { useMemo } from "react";
import { DiagramError, drawSequence } from "../../diagram-text";
import { Undrawn } from "../undrawn";
import { Drawing } from "./drawing";

/** A sequence diagram that is written as Mermaid. One that cannot be read is shown as it was written, with the reason. */
export function Sequence({ text }: { readonly text: string }) {
  const drawing = useMemo(() => {
    try {
      return drawSequence(text);
    } catch (error) {
      if (error instanceof DiagramError) return error.message;
      throw error;
    }
  }, [text]);
  if (typeof drawing !== "string") return <Drawing drawing={drawing} />;
  return <Undrawn text={text} reason={drawing} />;
}
