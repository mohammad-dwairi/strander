import type { PointerEvent } from 'react'

import type { Side } from '@ipc/types/side'
import { nearestSide } from '@records/canvas'
import { isMaking } from '../../controls'
import { isElsewhere, isWriting, partOf } from '../board-elements'
import type { BoardModel } from '../state/board-model'
import { drag } from './drag'
import { draw } from './draw'
import { frame } from './frame'
import { lay } from './lay'
import { pan } from './pan'
import { pointAt } from './point-at'
import { resize } from './resize'

/** What a press does on a node or a line, with the tool that selects. */
const pressPart = (event: PointerEvent, model: BoardModel, id: string) => {
  const { edges, selected, setChosen } = model.state
  model.doing.focusPart(id)
  const { handle, dot, end } = (event.target as HTMLElement).dataset
  const edge = edges.find((edge) => edge.id === id)
  if (edge && (end === 'from' || end === 'to')) {
    return draw(event, model, {
      edge: { id, end },
      from: end === 'to' ? { id: edge.fromNode, side: edge.fromSide } : { id: edge.toNode, side: edge.toSide }
    })
  }
  if (edge) {
    const others = [...selected].filter((other) => other !== id)
    if (!event.shiftKey) {
      setChosen(new Set([id]))
    } else {
      setChosen(new Set(selected.has(id) ? others : [...selected, id]))
    }
    return
  }
  if (dot) {
    return draw(event, model, { from: { id, side: dot as Side } })
  }
  if (handle) {
    return resize(event, model, id, handle)
  }
  drag(event, model, id)
}

/** What the pointer starts when it is pressed on the board. */
export const press = (event: PointerEvent, model: BoardModel) => {
  const { state, doing } = model
  const { tool } = state
  const { target, button } = event
  if (isElsewhere(state.board.current!, event) || isWriting(target)) {
    return
  }
  const isHand = state.isSpace.current || tool === 'hand'
  if (button === 1 || (button === 0 && isHand)) {
    doing.focusBoard()
    return pan(event, state)
  }
  if (button !== 0 || event.ctrlKey) {
    return
  }
  // The focus goes where it belongs here, and no words are selected.
  event.preventDefault()
  state.setEditing(undefined)
  const id = partOf(target)?.dataset.part
  if (isMaking(tool)) {
    doing.focusBoard()
    return lay(event, model, tool)
  }
  if (tool === 'line') {
    doing.focusBoard()
    const node = id && state.byId.get(id)
    return node && draw(event, model, { from: { id, side: nearestSide(node, pointAt(state, event)) } })
  }
  if (!id) {
    doing.focusBoard()
    return frame(event, state)
  }
  pressPart(event, model, id)
}
