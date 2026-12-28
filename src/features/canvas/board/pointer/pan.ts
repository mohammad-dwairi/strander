import type { PointerEvent } from 'react'

import { still } from '../state/live'
import type { BoardState } from '../state/use-board-state'
import { track } from './track'

/** Moves the view with the pointer. */
export const pan = (event: PointerEvent, { view: from, setView, setLive }: BoardState) => {
  event.preventDefault()
  setLive({ isPanning: true })
  track(event, {
    onMove: (_, { x, y }) => setView((view) => ({ ...view, x: from.x + x, y: from.y + y })),
    onEnd: () => setLive(still)
  })
}
