import type { Root, RootContent } from "hast";
import { createContext } from "react";

/** The paragraphs that stand in no other block but a step of a walkthrough. */
export const Tops = createContext<ReadonlySet<unknown>>(new Set());

/** The blocks of a text where a link alone is drawn as what it leads to: those at its top, and those of a step. */
export const topsOf = ({ children }: Root): readonly RootContent[] =>
  children.flatMap((node) =>
    node.type === "element" && node.properties.dataSteps !== undefined
      ? node.children.flatMap((step) =>
          step.type === "element" ? step.children : [],
        )
      : [node],
  );
