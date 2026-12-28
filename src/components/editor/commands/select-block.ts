import { type Command, NodeSelection, Selection } from 'prosemirror-state'

import { isList, isTextLine, nodes, unitOf, unitsOf } from '../schema'

/** Selects the block that the cursor is in, for Escape. */
export const selectBlock: Command = (state, dispatch) => {
  if (state.selection instanceof NodeSelection) {
    return false
  }
  const unit = unitOf(state)
  if (!unit) {
    return false
  }
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, unit.at)))
  return true
}

/** From a block that is selected to the one before or after it. */
export const walk =
  (by: -1 | 1): Command =>
  (state, dispatch) => {
    const { doc, selection, tr } = state
    if (!(selection instanceof NodeSelection)) {
      return false
    }
    const units = unitsOf(doc)
    const next = units[units.findIndex(({ at }) => at === selection.from) + by]
    if (!next) {
      if (by > 0) {
        goBelow(state, dispatch)
      }
      return true
    }
    dispatch?.(tr.setSelection(NodeSelection.create(doc, next.at)).scrollIntoView())
    return true
  }

/** Goes on writing at the end of the block that is selected. */
export const writeInBlock: Command = (state, dispatch) => {
  const { selection } = state
  if (!(selection instanceof NodeSelection) || selection.node.isAtom) {
    return false
  }
  const { node, from, to } = selection
  // Of an item the words of its own, and not those of the items in it.
  const isItem = node.type === nodes.list_item
  const last = isItem ? from + 1 + node.firstChild!.nodeSize : to
  const end = Selection.near(state.doc.resolve(last - 1), -1)
  dispatch?.(state.tr.setSelection(end).scrollIntoView())
  return true
}

/** Goes on below the last block when that is one that the cursor cannot leave, such as a table. */
export const goBelow: Command = (state, dispatch) => {
  const { doc, selection } = state
  const last = doc.lastChild!
  const isInLast = selection.$to.index(0) >= doc.childCount - 1
  if (!isInLast || isTextLine(last.type) || isList(last)) {
    return false
  }
  const { tr } = state
  tr.insert(doc.content.size, nodes.paragraph.create())
  tr.setSelection(Selection.atEnd(tr.doc))
  dispatch?.(tr.scrollIntoView())
  return true
}
