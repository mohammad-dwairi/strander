import type { FocusEvent } from 'react'

import { type Box, GRID } from '@records/canvas'
import type { BoardState } from '../state/use-board-state'

/** Scrolls as little as shows a box whole. */
const reveal = ({ size, setView }: BoardState, box: Box) =>
  setView((view) => {
    if (size.width === 0) {
      return view
    }
    const by = (start: number, length: number, room: number) =>
      start < 0 ? -start + GRID : Math.min(0, room - start - length - GRID)
    const { scale } = view
    const left = box.x * scale + view.x
    const top = box.y * scale + view.y
    return {
      scale,
      x: view.x + by(left, box.width * scale, size.width),
      y: view.y + by(top, box.height * scale, size.height)
    }
  })

/** Selects what the focus comes to by Tab. The pointer has chosen already, and a menu that closes gives the focus back. */
export const chooseFocused = ({ target }: FocusEvent<HTMLElement>, state: BoardState) => {
  const { selected, isTabbing, byId, setChosen } = state
  const id = target.dataset.part
  if (!id || selected.has(id) || !isTabbing.current) {
    return
  }
  setChosen(new Set([id]))
  const node = byId.get(id)
  if (node) {
    reveal(state, node)
  }
}
