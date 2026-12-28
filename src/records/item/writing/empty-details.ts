import type { ItemDetails } from "../../../ipc/types/item-details";
import type { ItemKind } from "../../../ipc/types/item-kind";

/** A new item of a kind, in its format and with nothing written in it. */
export function emptyDetails(title: string, kind: ItemKind): ItemDetails {
  switch (kind) {
    case "plan":
      return {
        title,
        content: {
          kind,
          goal: "",
          approach: "",
          decisions: [],
          steps: [],
          openQuestions: "",
        },
      };
    case "canvas":
      return {
        title,
        content: { kind, nodes: [], edges: [], background: "dots" },
      };
    case "document":
      return { title, content: { kind, text: "", screens: "headings" } };
    case "page":
      return { title, content: { kind, html: "" } };
    default:
      return { title, content: { kind, text: "" } };
  }
}
