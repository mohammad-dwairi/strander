import type { ElementContent } from "hast";

export const wordsOf = (node: ElementContent): string =>
  node.type === "element"
    ? node.children.map(wordsOf).join("")
    : node.type === "text"
      ? node.value
      : "";
