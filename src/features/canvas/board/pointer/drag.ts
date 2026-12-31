import type { PointerEvent } from 'react'
import { v7 as newId } from 'uuid'

import { track } from '@components/pointer'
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
  type Parts,
  pick,
  type Point,
  snapMoved,
  toFront,
  withContents
} from '@records/canvas'
import { type BoardModel, type BoardState, still } from '../state'
import { REACH } from './reach'

interface Dragged {
  readonly canvas: Canvas
  /** What is new on it. */
  readonly copy?: Parts
  /** What is dragged, and what is in a group of it. */
  readonly moving: Ids
  readonly box: Box
  /** What the edges of it can meet. */
  readonly others: readonly Box[]
  readonly chosen: Ids
}

/** What a drag starts with: what is on the board, or a copy of it that is dragged off. */
const begin = ({ saved, isSeen, setRefused }: BoardState, ids: Ids, isCopy: boolean): Dragged => {
  const wanted = isCopy ? copyOf(pick(saved, ids), { x: 0, y: 0 }, newId) : undefined
  const copy = wanted && hasRoomFor(saved, wanted) ? wanted : undefined
  if (wanted && !copy) {
    setRefused('full')
  }
  const canvas = copy ? join(saved, copy) : saved
  const chosen = copy ? new Set(copy.nodes.map(({ id }) => id)) : ids
  const moving = withContents(canvas.nodes, chosen)
  const box = boundsOf(canvas.nodes.filter(({ id }) => moving.has(id)))!
  const others = canvas.nodes.filter((node) => !moving.has(node.id) && isSeen(node) && !isWithin(box, node))
  return { canvas, copy, moving, box, others, chosen }
}

/** Where a drag has led to. With ⇧ it goes along one axis, and with the space bar it meets no edge of the others. */
const dragged = ({ view, isSpace }: BoardState, { box, others }: Dragged, by: Point, isOnAxis: boolean) => {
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
    by: { x: staysX ? 0 : snapped.box.x - box.x, y: staysY ? 0 : snapped.box.y - box.y },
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
  let moved: Point | undefined
  track(event, {
    onMove: (event, by) => {
      start ??= begin(state, ids, event.altKey)
      const next = dragged(state, start, by, event.shiftKey)
      moved = next.by
      setLive({ canvas: move(start.canvas, start.moving, moved), guides: next.guides })
    },
    onDrop: () => {
      if (!start || !moved) {
        return
      }
      const { copy, moving, chosen } = start
      const by = moved
      doing.commitToLatest((canvas) => toFront(move(copy ? join(canvas, copy) : canvas, moving, by), moving), copy)
      setChosen(chosen)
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
