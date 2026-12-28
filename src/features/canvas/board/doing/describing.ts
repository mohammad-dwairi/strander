import { v7 as newId } from 'uuid'

import { isSequence } from '@components/diagram-text'
import { boundsOf, hasRoomFor, move, openSpot, type Parts, readDiagram, sequenceCard } from '@records/canvas'
import type { BoardState } from '../state/use-board-state'
import type { Growing } from './growing'

/** Puts what a text says on the board, and throws a `DiagramError` when it is no diagram. */
export const describingOf = ({ nodes, saved, seen, show }: BoardState, { grow }: Growing) => {
  /** Puts a diagram that was read of a text where there is room for it. */
  const addDiagram = (diagram: Parts) => {
    const box = boundsOf(diagram.nodes)!
    const { x, y } = openSpot(nodes, box, seen)
    grow(move(diagram, new Set(diagram.nodes.map(({ id }) => id)), { x: x - box.x, y: y - box.y }))
    if (hasRoomFor(saved, diagram)) {
      show({ ...box, x, y })
    }
  }
  return (text: string) => {
    if (!isSequence(text)) {
      return addDiagram(readDiagram(text))
    }
    const { width, height, text: own } = sequenceCard(text)
    const box = { ...openSpot(nodes, { width, height }, seen), width, height }
    grow({ nodes: [{ type: 'text', id: newId(), ...box, colour: null, text: own }], edges: [] })
    show(box)
  }
}
