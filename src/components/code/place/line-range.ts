import type { EditorState } from '@codemirror/state'

/** The first and the last of some lines, from 1. */
export interface LineRange {
  readonly from: number
  readonly to: number
}

/** The lines that something is selected in, or the one of the cursor. One that only the end of the selection touches is not. */
export const selectedLines = ({ doc, selection: { main } }: EditorState): LineRange => {
  const from = doc.lineAt(main.from).number
  const last = doc.lineAt(main.to)
  return { from, to: main.to === last.from && last.number > from ? last.number - 1 : last.number }
}
