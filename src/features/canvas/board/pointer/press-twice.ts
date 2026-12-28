import type { MouseEvent } from 'react'

import { isGroup } from '@records/canvas'
import { isElsewhere, isWriting, partOf } from '../board-elements'
import type { BoardModel } from '../state/board-model'
import { pointAt } from './point-at'

/** Writes in what is pressed twice, or a new card where there is nothing. */
export const pressTwice = (event: MouseEvent, { state, doing }: BoardModel) => {
  const { board, byId, tool } = state
  if (isElsewhere(board.current!, event) || isWriting(event.target) || tool !== 'select') {
    return
  }
  const target = event.target as Element
  const id = partOf(target)?.dataset.part
  const end = target.closest<HTMLElement>('[data-at]')?.dataset.at as 'from' | 'to' | undefined
  const isName = target.closest('[data-label]') !== null
  const node = id && byId.get(id)
  // Within a group a card is written as anywhere else on the board.
  if (id && !(node && isGroup(node) && !isName)) {
    doing.edit(id, end, { x: event.clientX, y: event.clientY })
  } else {
    doing.write({ at: pointAt(state, event) })
  }
}
