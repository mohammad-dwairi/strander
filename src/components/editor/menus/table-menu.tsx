import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import type { FC } from 'react'

import { cellAt } from '../table'
import { OfTable } from './of-table'

export interface TableMenuProps {
  readonly view: EditorView
  readonly state: EditorState
}

/** The button at the corner of the table that the cursor is in, with what can be done with it. ⇧F10 opens it too. */
export const TableMenu: FC<TableMenuProps> = ({ view, state }) => {
  const place = cellAt(state.selection.$from)
  return place && <OfTable view={view} place={place} />
}
