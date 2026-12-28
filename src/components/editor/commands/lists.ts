import type { ResolvedPos } from 'prosemirror-model'
import { liftListItem, wrapInList } from 'prosemirror-schema-list'
import { type Command, type EditorState, Selection, type Transaction } from 'prosemirror-state'

import { isList, nodes, taskAttrs } from '../schema'

/** The item that a place is in, with its depth. */
export const itemAround = ($at: ResolvedPos) => {
  for (let depth = $at.depth; depth > 0; depth -= 1) {
    if ($at.node(depth).type === nodes.list_item) {
      return { depth, item: $at.node(depth), at: $at.before(depth) }
    }
  }
  return undefined
}

/** Takes a line out of every list. */
export const outOfList: Command = (state, dispatch) => {
  let isLifted = false
  const { tr } = state
  let now = state
  while (itemAround(now.selection.$from)) {
    const before: EditorState = now
    liftListItem(nodes.list_item)(before, (step) => {
      step.steps.forEach((each) => tr.step(each))
      now = now.apply(step)
    })
    if (now === before) {
      break
    }
    isLifted = true
  }
  if (isLifted) {
    dispatch?.(tr)
  }
  return isLifted
}

/** Takes a line out of every list and quote. */
export const flatten: Command = (state, dispatch) => {
  let isChanged = false
  const { tr } = state
  let now = state
  const step = (change: Transaction) => {
    change.steps.forEach((each) => tr.step(each))
    now = now.apply(change)
    isChanged = true
  }
  while (now.selection.$from.depth > 1) {
    const { doc, selection } = now
    const isLifted = itemAround(selection.$from) ? liftListItem(nodes.list_item)(now, step) : liftOut(now, step)
    if (!isLifted || now.doc.eq(doc)) {
      break
    }
  }
  if (!isChanged) {
    return false
  }
  tr.setSelection(Selection.fromJSON(tr.doc, now.selection.toJSON()))
  dispatch?.(tr)
  return true
}

export const liftOut: Command = (state, dispatch) => {
  const { $from, $to } = state.selection
  const range = $from.blockRange($to, (node) => node.type === nodes.blockquote)
  if (!range) {
    return false
  }
  dispatch?.(state.tr.lift(range, range.depth - 1))
  return true
}

export const setTask =
  (isDone: boolean | null): Command =>
  (state, dispatch) => {
    const { $from, $to } = state.selection
    const { tr } = state
    const range = $from.blockRange($to, isList)
    if (!range) {
      return false
    }
    let at = range.start
    for (let place = range.startIndex; place < range.endIndex; place += 1) {
      tr.setNodeMarkup(at, null, taskAttrs(isDone))
      at += range.parent.child(place).nodeSize
    }
    dispatch?.(tr)
    return true
  }

/** Makes the list around the selection one of another kind, or puts lines without a list into one. */
export const inList =
  (kind: 'bullet_list' | 'ordered_list'): Command =>
  (state, dispatch) => {
    const { $from, $to } = state.selection
    const range = $from.blockRange($to, isList)
    if (!range) {
      return wrapInList(nodes[kind])(state, dispatch)
    }
    if (range.parent.type === nodes[kind]) {
      return false
    }
    const { isLoose } = range.parent.attrs as { readonly isLoose: boolean }
    const at = $from.before(range.depth)
    dispatch?.(state.tr.setNodeMarkup(at, nodes[kind], { isLoose }))
    return true
  }
