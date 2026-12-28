import type { Command } from "prosemirror-state";
import { cell, change, inCell, rowsOf } from "./cells";

/** Adds a row before or after the one that the cursor is in. The names stay the first one. */
export const addRow = (by: 0 | 1): Command =>
  inCell(({ tr }, place) => {
    const at = Math.max(1, place.row + by);
    const rows = rowsOf(place.table);
    return change(tr, place, rows.toSpliced(at, 0, []), at, place.column);
  });

export const addColumn = (by: 0 | 1): Command =>
  inCell(({ tr }, place) => {
    const at = place.column + by;
    const rows = rowsOf(place.table).map((row) => row.toSpliced(at, 0, cell()));
    return change(tr, place, rows, place.row, at);
  });

export const removeRow: Command = inCell(({ tr }, place) => {
  const rows = rowsOf(place.table).toSpliced(place.row, 1);
  const { row, column } = place;
  return change(tr, place, rows, Math.min(row, rows.length - 1), column);
});

export const removeColumn: Command = inCell(({ tr }, place) => {
  const { row, column } = place;
  const rows = rowsOf(place.table).map((cells) => cells.toSpliced(column, 1));
  return change(tr, place, rows, row, Math.min(column, rows[0].length - 1));
});

/** Moves the row or the column of the cursor by one. */
export const moveRow = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const rows = rowsOf(place.table);
    const to = place.row + by;
    if (place.row === 0 || to < 1 || to >= rows.length) return false;
    const moved = rows
      .toSpliced(place.row, 1)
      .toSpliced(to, 0, rows[place.row]);
    return change(tr, place, moved, to, place.column);
  });

export const moveColumn = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const { column } = place;
    const to = column + by;
    if (to < 0 || to >= place.table.child(0).childCount) return false;
    const rows = rowsOf(place.table).map((row) =>
      row.toSpliced(column, 1).toSpliced(to, 0, row[column]),
    );
    return change(tr, place, rows, place.row, to);
  });
