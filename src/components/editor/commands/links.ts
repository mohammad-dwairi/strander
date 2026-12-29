import type { Command, EditorState } from 'prosemirror-state'

import { marks, nodes } from '../schema'
import { freeDepth } from '../steps'

/** The link that the selection is in or starts in, with where it is. */
export const linkAt = (state: EditorState) => {
  const { $from, from, to, empty } = state.selection
  const { parent } = $from
  const start = $from.start()
  let found: { from: number; to: number; href: string; title: string | null } | undefined
  parent.forEach((node, offset) => {
    const link = marks.link.isInSet(node.marks)
    const at = start + offset
    const end = at + node.nodeSize
    const isIn = empty ? at <= from && end >= from : at < to && end > from
    if (!link || !isIn) {
      return
    }
    const { href, title } = link.attrs as { href: string; title: string | null }
    if (found?.href === href && found.to === at) {
      found.to = end
    } else {
      found ??= { from: at, to: end, href, title }
    }
  })
  return found
}

/** The same when nothing but the link is in its block, which stands in no other one. */
export const linkAlone = (state: EditorState) => {
  const { $from } = state.selection
  const link = linkAt(state)
  const isAlone =
    link?.from === $from.start() &&
    link.to === $from.end() &&
    $from.depth === freeDepth($from) &&
    $from.parent.type === nodes.paragraph
  return isAlone ? link : undefined
}

/** Gives the selected words an address, or takes it away when there is none. */
export const setLink =
  (href: string): Command =>
  (state, dispatch) => {
    const { from, to } = linkAt(state) ?? state.selection
    if (from === to) {
      return false
    }
    const { tr } = state
    tr.removeMark(from, to, marks.link)
    if (href) {
      tr.addMark(from, to, marks.link.create({ href }))
    }
    dispatch?.(tr)
    return true
  }
