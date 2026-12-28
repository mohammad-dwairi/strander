import type { Node } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import styles from "../editor.module.css";
import { nodes } from "../schema";
import { isOnEmptyLine } from "../steps";
import { cellAt } from "../table";
import { isDrawnCode } from "./enter-source";
import { hasFocus } from "./focus";

const HINT = "Write, or press / to add something";

/** What an empty text asks for, what an empty line offers, and which block of Markdown is open to write in. */
export const hints = (placeholder: string) =>
  new Plugin({
    props: {
      decorations(state) {
        const { doc, selection } = state;
        const { $from, empty } = selection;
        const around = (
          at: number,
          node: Node,
          attrs: Record<string, string>,
        ) =>
          DecorationSet.create(doc, [
            Decoration.node(at, at + node.nodeSize, attrs),
          ]);
        const [only] = doc.children;
        const isEmpty =
          doc.childCount === 1 &&
          only.type === nodes.paragraph &&
          only.content.size === 0;
        if (isEmpty)
          return around(0, only, {
            class: styles.empty,
            "data-placeholder": placeholder,
          });
        if (!hasFocus(state) || $from.depth === 0) return null;
        const { parent } = $from;
        if (parent.type === nodes.source || isDrawnCode(parent))
          return around($from.before(), parent, { class: styles.open });
        const cell = cellAt($from);
        if (cell) return around(cell.at, cell.table, { class: styles.open });
        const isLine = empty && isOnEmptyLine($from);
        return isLine
          ? around($from.before(), parent, {
              class: styles.empty,
              "data-placeholder": HINT,
            })
          : null;
      },
    },
  });
