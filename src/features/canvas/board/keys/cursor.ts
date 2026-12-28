import { isWriting } from '../board-elements'
import type { View } from '../state/view'

/** Where on the screen the cursor of a text of the board is, unless words are selected. */
export const cursorIn = (board: HTMLElement): DOMRect | undefined => {
  const selection = getSelection()
  const { focusNode, isCollapsed } = selection ?? {}
  if (!focusNode || !isCollapsed || !board.contains(focusNode)) {
    return undefined
  }
  const around = focusNode instanceof Element ? focusNode : focusNode.parentElement!
  if (!isWriting(around)) {
    return undefined
  }
  // In an empty line the cursor has no box of its own.
  const [box] = selection!.getRangeAt(0).getClientRects?.() ?? []
  return box ?? around.getBoundingClientRect()
}

/** The room that the cursor keeps to the edges of the board, and to the tools at its lower one. */
const ROOM = { side: 24, top: 24, bottom: 80 }

/** The same view, or one where the cursor is in sight too. */
export const keepInSight = (view: View, cursor: DOMRect, board: HTMLElement): View => {
  const { left, top, right, bottom, width } = board.getBoundingClientRect()
  if (width === 0) {
    return view
  }
  const by = (over: number, under: number) => (over > 0 ? over : Math.min(0, under))
  const x = by(left + ROOM.side - cursor.left, right - ROOM.side - cursor.right)
  const y = by(top + ROOM.top - cursor.top, bottom - ROOM.bottom - cursor.bottom)
  return x === 0 && y === 0 ? view : { ...view, x: view.x + x, y: view.y + y }
}
