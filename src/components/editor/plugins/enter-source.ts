import type { Node } from "prosemirror-model";
import { type Command, Selection } from "prosemirror-state";
import { isDiagram } from "../../diagram";
import { isDrawn, type TableLook } from "../../markdown";
import { nodes } from "../schema";

export const isDrawnCode = (node?: Node | null) =>
  node?.type === nodes.code_block &&
  isDiagram(node.attrs.language, node.textContent);

const isDrawnTable = (node?: Node | null) =>
  node?.type === nodes.table && isDrawn(node.attrs.look as TableLook | null);

/** Into the Markdown of a block that is drawn, the code of a diagram or the cells of a chart: the arrow keys would pass over it. */
export const enterSource =
  (by: -1 | 1): Command =>
  (state, dispatch, view) => {
    const { $head, empty } = state.selection;
    if (!empty || $head.depth === 0) return false;
    if (!view?.endOfTextblock(by < 0 ? "up" : "down")) return false;
    // Only from the last line of what comes before it, which can be a list.
    for (let depth = 1; depth < $head.depth; depth += 1) {
      const edge = by < 0 ? 0 : $head.node(depth).childCount - 1;
      if ($head.index(depth) !== edge) return false;
    }
    const edge = by < 0 ? $head.before(1) : $head.after(1);
    const { nodeBefore, nodeAfter } = state.doc.resolve(edge);
    const node = by < 0 ? nodeBefore : nodeAfter;
    if (
      node?.type !== nodes.source &&
      !isDrawnCode(node) &&
      !isDrawnTable(node)
    )
      return false;
    const at = by < 0 ? edge - 1 : edge + 1;
    dispatch?.(
      state.tr
        .setSelection(Selection.near(state.doc.resolve(at), by))
        .scrollIntoView(),
    );
    return true;
  };
