import { Fragment, type Node } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import type { TableLook } from "../../markdown";
import { marks, nodes } from "../schema";
import { change, inCell, rowsOf } from "./cells";

const isBold = (cell: Node) =>
  cell.content.size > 0 &&
  cell.children.every(({ marks: on }) => marks.strong.isInSet(on));

/** Which option of a comparison is chosen, or -1. */
export const chosenIn = (table: Node) =>
  table.child(0).children.findIndex(isBold);

/** Says that the option of the cursor's column is the chosen one, or none if it was. */
export const chooseColumn: Command = inCell(({ tr }, place) => {
  const chosen = chosenIn(place.table);
  const [head, ...rows] = rowsOf(place.table);
  const bold = marks.strong.create();
  const names = head.map((name, column) => {
    const isNew = column === place.column && column !== chosen;
    if (!isNew && !isBold(name)) return name;
    return name.copy(
      Fragment.from(
        name.children.map((words) =>
          words.mark(
            isNew
              ? bold.addToSet(words.marks)
              : bold.removeFromSet(words.marks),
          ),
        ),
      ),
    );
  });
  return change(tr, place, [names, ...rows], place.row, place.column);
});

/** Shows the table at a place as something else. Its words stay as they are. */
export const showTableAs =
  (at: number, look: TableLook | null): Command =>
  (state, dispatch) => {
    if (state.doc.nodeAt(at)?.type !== nodes.table) return false;
    dispatch?.(state.tr.setNodeAttribute(at, "look", look));
    return true;
  };
