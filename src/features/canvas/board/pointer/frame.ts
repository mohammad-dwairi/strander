import type { PointerEvent } from 'react'

import { boxBetween, doTouch, isGroup, isWithin } from '@records/canvas'
import { still } from '../state/live'
import { type BoardState, NONE } from '../state/use-board-state'
import { pointAt } from './point-at'
import { track } from './track'

/** Selects what a frame is drawn around, and what it touches. */
export const frame = (event: PointerEvent, state: BoardState) => {
  const { nodes, selected, setChosen, setLive } = state
  const from = pointAt(state, event)
  const isAdding = event.shiftKey
  const before = isAdding ? selected : NONE
  track(event, {
    onMove: (event) => {
      const frame = boxBetween(from, pointAt(state, event))
      const caught = nodes.filter((node) => (isGroup(node) ? isWithin(node, frame) : doTouch(node, frame)))
      setChosen(new Set([...before, ...caught.map(({ id }) => id)]))
      setLive({ frame })
    },
    onPress: () => {
      if (!isAdding) {
        setChosen(NONE)
      }
    },
    onEnd: () => setLive(still)
  })
}
