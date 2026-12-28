import type { PointerEvent } from 'react'

import type { BoardState } from '../state'
import { still } from '../state'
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
