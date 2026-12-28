import type { EditorState } from '@codemirror/state'

import type { ChosenLines } from './types'

/** The lines that are selected. One that only the end of the selection touches is not. */
export const linesOf = ({ selection, doc }: EditorState): ChosenLines | undefined => {
  const { empty, from, to } = selection.main
  if (empty) {
    return undefined
  }
  const first = doc.lineAt(from)
  const last = doc.lineAt(to)
  const isTouched = last.from === to && last.number > first.number
  return [first.number, last.number - (isTouched ? 1 : 0)]
}
