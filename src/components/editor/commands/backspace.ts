import { setBlockType } from 'prosemirror-commands'
import { liftListItem } from 'prosemirror-schema-list'
import { type Command, Selection } from 'prosemirror-state'

import { isBox, nodes } from '../schema'
import { backspaceInStep } from '../steps'
import { clearSelectedCells } from '../table'
import { boxOfHead, unbox } from './boxes'
import { liftOut } from './lists'

/** The one line that a note has cannot go into its title, so the cursor goes there instead. */
const leaveOnlyLine: Command = ({ doc, selection: { $from }, tr }, dispatch) => {
  const isAlone = isBox($from.node(1)) && $from.node(1).childCount === 2
  if ($from.depth !== 2 || !isAlone) {
    return false
  }
  const head = Selection.near(doc.resolve($from.before() - 1), -1)
  dispatch?.(tr.setSelection(head).scrollIntoView())
  return true
}

/** The first block of an item or a quote is out of it. */
const leaveAround: Command = (state, dispatch) => {
  const { $from } = state.selection
  const isFirst = $from.depth > 1 && $from.index($from.depth - 1) === 0
  if (!isFirst) {
    return false
  }
  const around = $from.node($from.depth - 1)
  if (around.type === nodes.list_item) {
    return liftListItem(nodes.list_item)(state, dispatch)
  }
  return around.type === nodes.blockquote && liftOut(state, dispatch)
}

/** What Backspace does at the start of a line that is more than text: it is text again. */
export const backspace: Command = (state, dispatch) => {
  if (clearSelectedCells(state, dispatch) || backspaceInStep(state, dispatch)) {
    return true
  }
  const { $from, empty } = state.selection
  if (!empty || $from.parentOffset > 0) {
    return false
  }
  const box = boxOfHead(state.selection)
  if (box) {
    return unbox(box.at)(state, dispatch)
  }
  if (leaveOnlyLine(state, dispatch)) {
    return true
  }
  const { type } = $from.parent
  if (type === nodes.heading || type === nodes.code_block) {
    return setBlockType(nodes.paragraph)(state, dispatch)
  }
  return leaveAround(state, dispatch)
}
