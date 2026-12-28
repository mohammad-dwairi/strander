import type { PointerEvent } from 'react'

import { type Box, boxBetween } from '@records/canvas'
import type { Made } from '../../controls'
import type { BoardModel } from '../state/board-model'
import { still } from '../state/live'
import { pointAt } from './point-at'
import { track } from './track'

/** Makes something where the pointer is pressed, or as large as it is dragged. */
export const lay = (event: PointerEvent, { state, doing }: BoardModel, made: Made) => {
  const at = pointAt(state, event)
  let box: Box | undefined
  track(event, {
    onMove: (event) => {
      box = boxBetween(at, pointAt(state, event))
      state.setLive({ frame: box })
    },
    onDrop: () => doing.make(made, { box }),
    onPress: () => doing.make(made, { at }),
    onEnd: () => state.setLive(still)
  })
}
