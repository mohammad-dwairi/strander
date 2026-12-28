import { use, useMemo } from "react";
import { DiagramError } from "../diagram-text";
import { GraphContext } from "./graph-context";
import { Undrawn } from "./undrawn";

export function Graph({ text }: { readonly text: string }) {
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
