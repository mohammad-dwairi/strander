import type { MouseEvent } from 'react'

import { isElsewhere, isWriting, partOf } from '../board-elements'
import { type BoardState, NONE } from '../state/use-board-state'
import { pointAt } from './point-at'

/** Opens the menu of what is under the pointer, which is selected by it. */
export const openMenu = (event: MouseEvent, state: BoardState) => {
  const { board, selected, setChosen, setMenu } = state
  if (isElsewhere(board.current!, event) || isWriting(event.target)) {
    return
  }
  event.preventDefault()
  const id = partOf(event.target)?.dataset.part
  if (id && !selected.has(id)) {
    setChosen(new Set([id]))
  }
  if (!id) {
    setChosen(NONE)
  }
  setMenu({ at: { x: event.clientX, y: event.clientY }, spot: { at: pointAt(state, event) } })
}
