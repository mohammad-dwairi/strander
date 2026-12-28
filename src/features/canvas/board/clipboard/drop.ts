import type { DragEvent } from 'react'

import { itemDragType } from '@records/item'
import { pointAt } from '../pointer/point-at'
import type { BoardModel } from '../state/board-model'

/** Only an item of the contents can be dropped on a board. */
const isItem = (event: DragEvent) => event.dataTransfer.types.includes(itemDragType)

/** Lets an item be dropped here. */
export const allowItem = (event: DragEvent) => {
  if (!isItem(event)) {
    return
  }
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
}

/** Shows an item that is dragged here from the contents. */
export const dropItem = (event: DragEvent, { state, doing }: BoardModel) => {
  if (!isItem(event)) {
    return
  }
  event.preventDefault()
  const itemId = event.dataTransfer.getData(itemDragType)
  if (state.items.some(({ id }) => id === itemId)) {
    doing.put({ type: 'item', itemId }, { at: pointAt(state, event) })
  }
}
