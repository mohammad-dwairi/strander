import type { EditorState } from 'prosemirror-state'

import { nodes } from '../schema'
import type { BlockKind } from './block-kind'

/** The kind of block that the selection starts in: the nearest one around it that has a name of its own. */
export const kindAt = ({ selection: { $from } }: EditorState): BlockKind => {
  const { type, attrs } = $from.parent
  if (type === nodes.heading) {
    return attrs.level === 2 ? 'heading' : 'small-heading'
  }
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const { type, attrs } = $from.node(depth)
    switch (type) {
      case nodes.list_item:
        if (attrs.isDone !== null) {
          return 'tasks'
        }
        return $from.node(depth - 1).type === nodes.ordered_list ? 'numbers' : 'bullets'
      case nodes.blockquote:
        return 'quote'
      case nodes.note:
        return 'note'
      case nodes.answer:
        return 'answer'
      case nodes.walkthrough:
        return 'walkthrough'
    }
  }
  return 'text'
}
