import { liftListItem, sinkListItem } from 'prosemirror-schema-list'
import type { Command } from 'prosemirror-state'

import { nodes } from '../schema'
import { nextCell } from '../table'
import { itemAround } from './lists'

/** Tab in a list never leaves the text, also when the item cannot go deeper. Elsewhere it goes on to the next field. */
export const indent: Command = (state, dispatch) => {
  if (nextCell(1)(state, dispatch)) {
    return true
  }
  if (!itemAround(state.selection.$from)) {
    return false
  }
  sinkListItem(nodes.list_item)(state, dispatch)
  return true
}

export const outdent: Command = (state, dispatch) => {
  if (nextCell(-1)(state, dispatch)) {
    return true
  }
  const around = itemAround(state.selection.$from)
  if (!around) {
    return false
  }
  // One that is not in another item stays in its list.
  if (around.depth > 2) {
    liftListItem(nodes.list_item)(state, dispatch)
  }
  return true
}
