import type { PointerEvent } from 'react'
import { v7 as newId } from 'uuid'

import type { CanvasNode } from '@ipc/types/canvas-node'
import {
  changeEdge,
  hasRoomFor,
  isGroup,
  isWithin,
  lineBetween,
  nearestSide,
  type Point,
  remove,
  usualEnds
} from '@records/canvas'
import { partOf } from '../board-elements'
import type { BoardModel } from '../state/board-model'
import { type LooseLine, still } from '../state/live'
import type { BoardState } from '../state/use-board-state'
import { pointAt } from './point-at'
import { track } from './track'

/** The node under the pointer that a line can lead to. A line to what is around its own start says nothing. */
const nodeUnder = ({ byId }: BoardState, { x, y }: Point, fromId: string): CanvasNode | undefined =>
  document
    .elementsFromPoint(x, y)
    .map((element) => byId.get(partOf(element)?.dataset.part ?? ''))
    .find((node) => node && node.id !== fromId && !(isGroup(node) && isWithin(byId.get(fromId)!, node)))

/** Lets an end of a line that is there lead to another node, or deletes the line where there is none. */
const changeLine = ({ state, doing }: BoardModel, { edge, over }: LooseLine) => {
  const { id, end } = edge!
  if (!over) {
    return doing.commit(remove(state.saved, new Set([id])))
  }
  const ends =
    end === 'to'
      ? { toNode: over.id, toSide: over.side, bends: [] }
      : { fromNode: over.id, fromSide: over.side, bends: [] }
  doing.commit(changeEdge(state.saved, id, ends))
}

const addLine = ({ state, doing }: BoardModel, { from }: LooseLine, over: NonNullable<LooseLine['over']>) => {
  const { saved, byId, setFull, setChosen } = state
  const id = newId()
  const added = {
    ...lineBetween(id, [from.id, from.side], [over.id, over.side]),
    ...usualEnds(byId.get(from.id), byId.get(over.id))
  }
  if (!hasRoomFor(saved, { nodes: [], edges: [added] })) {
    return setFull(true)
  }
  doing.commit({ ...saved, edges: [...saved.edges, added] })
  setChosen(new Set([id]))
}

/** Drags a new line out of a side, or an end of one that is there. */
export const draw = (event: PointerEvent, model: BoardModel, line: Omit<LooseLine, 'to' | 'over'>) => {
  const { state } = model
  let loose: LooseLine | undefined
  let isMenu = false
  track(event, {
    onMove: (event) => {
      const to = pointAt(state, event)
      const under = nodeUnder(state, { x: event.clientX, y: event.clientY }, line.from.id)
      loose = { ...line, to, over: under && { id: under.id, side: nearestSide(under, to) } }
      state.setLive({ line: loose })
    },
    onDrop: (event) => {
      if (!loose) {
        return
      }
      state.setTool('select')
      if (loose.edge) {
        changeLine(model, loose)
      } else if (loose.over) {
        addLine(model, loose, loose.over)
      } else {
        isMenu = true
        state.setMenu({ at: { x: event.clientX, y: event.clientY }, spot: { at: loose.to, line: loose } })
      }
    },
    onEnd: () => {
      // The line stays in sight while the person says what it leads to.
      if (!isMenu) {
        state.setLive(still)
      }
    }
  })
}
