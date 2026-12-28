import type { PointerEvent } from 'react'

import type { Canvas } from '@ipc/types/canvas'
import { leastSize, putNode, resized } from '@records/canvas'
import { handleOf } from '../../card'
import type { BoardModel } from '../state/board-model'
import { still } from '../state/live'
import { REACH } from './reach'
import { track } from './track'

/** Makes a node larger or smaller by one of its handles. */
export const resize = (event: PointerEvent, { state, doing }: BoardModel, id: string, name: string) => {
  const { byId, nodes, isSeen, saved, view, isSpace, setChosen, setLive } = state
  const node = byId.get(id)!
  const handle = handleOf(name)
  const others = nodes.filter((other) => other !== node && isSeen(other))
  let next: Canvas | undefined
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
      next = putNode(saved, id, { x, y, width, height })
      setLive({ canvas: next, guides })
    },
    onDrop: () => next && doing.commit(next),
    onEnd: () => setLive(still)
  })
}
