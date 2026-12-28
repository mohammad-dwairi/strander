import { type Command, TextSelection } from "prosemirror-state";
import type { TableLook } from "../../markdown";
import { nodes } from "../schema";
import { change, inCell, putIn, rowsOf, tableOf } from "./cells";

/** To the next cell, or to the one before. Behind the last one a row is added. */
export const nextCell = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const { table, at, row, column } = place;
    const width = table.child(0).childCount;
    const to = row * width + column + by;
    if (to < 0) return false;
    const [nextRow, nextColumn] = [Math.floor(to / width), to % width];
    return nextRow < table.childCount
      ? putIn(tr, table, at, nextRow, nextColumn)
      : change(tr, place, [...rowsOf(table), []], nextRow, 0);
  });

/** Return goes to the cell below. From the last row it adds one, and from an empty one there it leaves the table. */
export const cellBelow: Command = inCell(({ tr }, place) => {
  const { table, at, row, column } = place;
  if (row + 1 < table.childCount) return putIn(tr, table, at, row + 1, column);
  const isEmpty = row > 1 && table.child(row).textContent === "";
  if (!isEmpty)
    return change(tr, place, [...rowsOf(table), []], row + 1, column);
  const next = tableOf(
    rowsOf(table).slice(0, -1),
    table.attrs.look as TableLook | null,
  );
  tr.replaceWith(at, at + table.nodeSize, [next, nodes.paragraph.create()]);
  return tr
    .setSelection(TextSelection.create(tr.doc, at + next.nodeSize + 1))
    .scrollIntoView();
});
