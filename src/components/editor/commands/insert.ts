import type { NodeType } from "prosemirror-model";
import { type Command, TextSelection } from "prosemirror-state";
import { isTextLine, nodes } from "../schema";

/** Puts a block without words in the place of an empty one, or after one with words, and goes on under it. */
export const insert =
  (type: NodeType): Command =>
  (state, dispatch) => {
    const { $from } = state.selection;
    const { tr } = state;
    if ($from.depth === 0) return false;
    const top = $from.node(1);
    const isEmpty = isTextLine(top.type) && top.content.size === 0;
    const [from, to] = isEmpty
      ? [$from.before(1), $from.after(1)]
      : [$from.after(1), $from.after(1)];
    tr.replaceWith(from, to, [type.create(), nodes.paragraph.create()]);
    tr.setSelection(TextSelection.create(tr.doc, from + 2));
    dispatch?.(tr.scrollIntoView());
    return true;
  };
