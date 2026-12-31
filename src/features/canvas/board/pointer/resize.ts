import type { PointerEvent } from 'react'

import { track } from '@components/pointer'
import { type Box, leastSize, putNode, resized } from '@records/canvas'
import { handleOf } from '../../card'
import { type BoardModel, still } from '../state'
import { REACH } from './reach'

/** Makes a node larger or smaller by one of its handles. */
export const resize = (event: PointerEvent, { state, doing }: BoardModel, id: string, name: string) => {
  const { byId, nodes, isSeen, saved, view, isSpace, setChosen, setLive } = state
  const node = byId.get(id)!
  const handle = handleOf(name)
  const others = nodes.filter((other) => other !== node && isSeen(other))
  let last: Box | undefined
  setChosen(new Set([id]))
  track(event, {
    onMove: (_event, by) => {
      const { box, guides } = resized(
        node,
        handle,
        { x: by.x / view.scale, y: by.y / view.scale },
        leastSize(node),
        isSpace.current ? undefined : { others, reach: REACH / view.scale }
      )
      const { x, y, width, height } = box
      last = { x, y, width, height }
      setLive({ canvas: putNode(saved, id, last), guides })
    },
    onDrop: () => {
      const box = last
      if (box) {
        doing.commitToLatest((canvas) => putNode(canvas, id, box))
      }
    },
    onEnd: () => setLive(still)
  })
}
