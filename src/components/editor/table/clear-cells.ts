import { type Command, type EditorState, TextSelection, type Transaction } from 'prosemirror-state'

import { cellAt, placeOf } from './cells'

/** Empties the cells that a selection goes through, which stay: a table has the same cells in each row. */
export const clearCells = (state: EditorState): Transaction | undefined => {
  const { $from, $to, from, to } = state.selection
  const [first, last] = [cellAt($from), cellAt($to)]
  if (!first || !last || first.at !== last.at || $from.sameParent($to)) {
    return undefined
  }
  const { tr } = state
  const [left, right] = [first.column, last.column].toSorted((a, b) => a - b)
  // From the end, so that what comes before stays where it is.
  for (let row = last.row; row >= first.row; row -= 1) {
    for (let column = right; column >= left; column -= 1) {
      const start = placeOf(first.table, first.at, row, column) + 1
      const { size } = first.table.child(row).child(column).content
      if (size > 0) {
        tr.delete(start, start + size)
      }
    }
  }
  const start = placeOf(first.table, first.at, first.row, left) + 1
  tr.setSelection(TextSelection.create(tr.doc, start))
  return from < to ? tr : undefined
}

export const clearSelectedCells: Command = (state, dispatch) => {
  const tr = clearCells(state)
  if (!tr) {
    return false
  }
  dispatch?.(tr)
  return true
}
