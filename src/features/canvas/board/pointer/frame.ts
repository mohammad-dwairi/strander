import type { PointerEvent } from 'react'

import { track } from '@components/pointer'
import { boxBetween, doTouch, isGroup, isWithin } from '@records/canvas'
import { type BoardState, NONE, still } from '../state'
import { pointAt } from './point-at'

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
