import type { NodeType } from 'prosemirror-model'
import { type Command, TextSelection } from 'prosemirror-state'

import { nodes, placeForNew } from '../schema'

/** Puts a block without words in the place of an empty one, or after one with words, and goes on under it. */
export const insert =
  (type: NodeType): Command =>
  (state, dispatch) => {
    const place = placeForNew(state)
    if (!place) {
      return false
    }
    const { start, end } = place
    const { tr } = state
    tr.replaceWith(start, end, [type.create(), nodes.paragraph.create()])
    tr.setSelection(TextSelection.create(tr.doc, start + 2))
    dispatch?.(tr.scrollIntoView())
    return true
  }
