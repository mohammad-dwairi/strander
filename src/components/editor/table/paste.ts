import type { EditorState, Transaction } from "prosemirror-state";
import { nodes } from "../schema";
import { cell, cellAt, change, putIn, rowsOf, tableOf } from "./cells";

/** The rows of a text that a spreadsheet or a table gives to the clipboard, with a tab between two cells. */
export function gridIn(text: string): readonly string[][] | undefined {
  const rows = text
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => line.split("\t").map((words) => words.trim()));
  const [{ length }] = rows;
  // Lines that begin with a tab are code.
  const isGrid =
    length > 1 &&
    rows.every((row) => row.length === length) &&
    (rows.length > 1 ? rows.some(([first]) => first) : rows[0].every(Boolean));
  return isGrid ? rows : undefined;
}

/** Puts pasted cells into the table that the cursor is in, from its cell on, or makes a table of them on an empty line. */
export function pasteGrid(
  state: EditorState,
  grid: readonly (readonly string[])[],
): Transaction | undefined {
  const { $head } = state.selection;
  const place = cellAt($head);
  if (!place) {
    const isFree =
      $head.depth === 1 &&
      $head.parent.type === nodes.paragraph &&
      $head.parent.content.size === 0;
    if (!isFree || grid.length < 2) return undefined;
    const table = tableOf(
      grid.map((row) => row.map((word) => cell(null, word))),
    );
    const { tr } = state;
    const at = $head.before();
    tr.replaceWith(at, $head.after(), table);
    return putIn(tr, table, at, 0, 0);
  }
  const rows = rowsOf(place.table).map((row) => [...row]);
  grid.forEach((words, down) => {
    const row = (rows[place.row + down] ??= []);
    words.forEach((word, right) => {
      const column = place.column + right;
      while (row.length < column) row.push(cell());
      row[column] = cell(null, word);
    });
  });
  return change(state.tr, place, rows, place.row, place.column);
}
