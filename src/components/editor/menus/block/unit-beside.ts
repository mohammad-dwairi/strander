import { Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import { type Unit, unitAt } from '../../schema'
import { scaleOf } from '../../view'

/** Where a block is on the screen. */
export const boxOf = (view: EditorView, at: number) => (view.nodeDOM(at) as Element | null)?.getBoundingClientRect?.()

/** The block that is beside the pointer, wherever it is in the width of the page. */
export const unitBeside = (view: EditorView, y: number): Unit | undefined => {
  const { left, top, bottom } = view.dom.getBoundingClientRect()
  if (y < top || y > bottom) {
    return undefined
  }
  // Far enough in that the words of an item are nearer than those around its list.
  const found = view.posAtCoords({
    left: left + 30 * scaleOf(view.dom),
    top: y
  })
  if (!found) {
    return undefined
  }
  const { doc } = view.state
  const place = found.inside >= 0 ? found.inside : found.pos
  const node = found.inside >= 0 ? doc.nodeAt(place) : null
  if (node?.isAtom && doc.resolve(place).depth === 0) {
    return { at: place, node }
  }
  return unitAt(doc.resolve(found.pos))
}

/** The middle of the first line of a block. */
export const middleOf = (view: EditorView, { at, node }: Unit) => {
  const box = boxOf(view, at)
  if (!box) {
    return undefined
  }
  if (node.isAtom || node.type.spec.code) {
    return box.top + Math.min(box.height / 2, 20 * scaleOf(view.dom))
  }
  const { top, bottom } = view.coordsAtPos(Selection.near(view.state.doc.resolve(at + 1)).from)
  return (top + bottom) / 2
}
