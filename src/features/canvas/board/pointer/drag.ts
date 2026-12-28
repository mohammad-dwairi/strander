import type { PointerEvent } from 'react'
import { v7 as newId } from 'uuid'

import type { Canvas } from '@ipc/types/canvas'
import {
  boundsOf,
  type Box,
  copyOf,
  hasRoomFor,
  type Ids,
  isWithin,
  join,
  move,
  pick,
  type Point,
  snapMoved,
  toFront,
  withContents
} from '@records/canvas'
import type { BoardModel } from '../state/board-model'
import { still } from '../state/live'
import type { BoardState } from '../state/use-board-state'
import { REACH } from './reach'
import { track } from './track'

interface Dragged {
  readonly canvas: Canvas
  /** What is dragged, and what is in a group of it. */
  readonly moving: Ids
  readonly box: Box
  /** What the edges of it can meet. */
  readonly others: readonly Box[]
  readonly chosen: Ids
}

/** What a drag starts with: what is on the board, or a copy of it that is dragged off. */
const begin = ({ saved, isSeen, setFull }: BoardState, ids: Ids, isCopy: boolean): Dragged => {
  let canvas = saved
  let chosen = ids
  if (isCopy) {
    const copy = copyOf(pick(saved, ids), { x: 0, y: 0 }, newId)
    if (hasRoomFor(saved, copy)) {
      canvas = join(saved, copy)
      chosen = new Set(copy.nodes.map(({ id }) => id))
    } else {
      setFull(true)
    }
  }
  const moving = withContents(canvas.nodes, chosen)
  const box = boundsOf(canvas.nodes.filter(({ id }) => moving.has(id)))!
  const others = canvas.nodes.filter((node) => !moving.has(node.id) && isSeen(node) && !isWithin(box, node))
  return { canvas, moving, box, others, chosen }
}

/** Where a drag has led to. With ⇧ it goes along one axis, and with the space bar it meets no edge of the others. */
const dragged = (
  { view, isSpace }: BoardState,
  { box, others, canvas, moving }: Dragged,
  by: Point,
  isOnAxis: boolean
) => {
  const isAcross = Math.abs(by.x) >= Math.abs(by.y)
  const staysX = isOnAxis && !isAcross
  const staysY = isOnAxis && isAcross
  const moved = {
    ...box,
    x: box.x + (staysX ? 0 : by.x / view.scale),
    y: box.y + (staysY ? 0 : by.y / view.scale)
  }
  const snapped = isSpace.current ? { box: moved, guides: [] } : snapMoved(moved, others, REACH / view.scale)
  return {
    canvas: move(canvas, moving, {
      x: staysX ? 0 : snapped.box.x - box.x,
      y: staysY ? 0 : snapped.box.y - box.y
    }),
    guides: snapped.guides
  }
}

/** Drags a node with all that is selected. A press alone selects it. */
export const drag = (event: PointerEvent, { state, doing }: BoardModel, id: string) => {
  const { selected, setChosen, setLive } = state
  const { shiftKey } = event
  const wasSelected = selected.has(id)
  const ids: Ids = wasSelected ? selected : new Set(shiftKey ? [...selected, id] : [id])
  if (!wasSelected) {
    setChosen(ids)
  }
  let start: Dragged | undefined
  let next: Canvas | undefined
  track(event, {
    onMove: (event, by) => {
      start ??= begin(state, ids, event.altKey)
      const { canvas, guides } = dragged(state, start, by, event.shiftKey)
      next = canvas
      setLive({ canvas, guides })
    },
    onDrop: () => {
      if (!start || !next) {
        return
      }
      doing.commit(toFront(next, start.moving))
      setChosen(start.chosen)
    },
    onPress: () => {
      if (shiftKey && wasSelected) {
        setChosen(new Set([...selected].filter((other) => other !== id)))
      } else if (!shiftKey) {
        setChosen(new Set([id]))
      }
    },
    onEnd: () => setLive(still)
  })
}
