import type { EditorState } from '@codemirror/state'

import { selectedLines } from '../place'
import type { ChosenLines } from './types'

/** The lines that are selected, or nothing for a cursor alone. */
export const linesOf = (state: EditorState): ChosenLines | undefined => {
  const { from, to } = selectedLines(state)
  return state.selection.main.empty ? undefined : [from, to]
}
