import type { Command, EditorState, Transaction } from 'prosemirror-state'

import { taskAttrs } from '../schema'
import { itemAround } from './lists'

/** Marks a task as done, or as open again. */
export const toggleTask = (state: EditorState, at: number): Transaction => {
  const { isDone } = state.doc.nodeAt(at)!.attrs
  return state.tr.setNodeMarkup(at, null, taskAttrs(!isDone))
}

export const toggleTaskAround: Command = (state, dispatch) => {
  const around = itemAround(state.selection.$from)
  if (!around || around.item.attrs.isDone === null) {
    return false
  }
  dispatch?.(toggleTask(state, around.at))
  return true
}
