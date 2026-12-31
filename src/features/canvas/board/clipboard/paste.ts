import type { ClipboardEvent } from 'react'
import { v7 as newId } from 'uuid'

import { DiagramError, isGraph, isSequence } from '@components/diagram-text'
import { boundsOf, copyOf, openSpot, type Parts } from '@records/canvas'
import { isWriting } from '../board-elements'
import type { BoardModel } from '../state'
import { lastCopied } from './last-copied'

/** The most letters of a text that become a card. */
const LONGEST = 10_000

/** Puts the cards on the board that were copied of this canvas or another one. */
const pasteCards = ({ state, doing }: BoardModel, copied: Parts) => {
  // Cards of another place would show items that are not here.
  const nodes = copied.nodes.filter((node) => node.type !== 'item' || state.itemOf(node))
  const box = boundsOf(nodes)
  if (!box) {
    return
  }
  const { x, y } = openSpot(state.nodes, box, state.seen)
  const left = new Set(nodes.map(({ id }) => id))
  const edges = copied.edges.filter(({ fromNode, toNode }) => left.has(fromNode) && left.has(toNode))
  doing.grow(copyOf({ ...copied, nodes, edges }, { x: x - box.x, y: y - box.y }, newId))
}

/** Draws a text that is a diagram, and says whether it is one. What cannot be read as one is a text as any other. */
const pasteDiagram = (text: string, { doing }: BoardModel) => {
  if (!isGraph(text) && !isSequence(text)) {
    return false
  }
  try {
    doing.describe(text)
    return true
  } catch (error) {
    if (!(error instanceof DiagramError)) {
      throw error
    }
    return false
  }
}

/** Pastes cards, a diagram, or a text as a card. */
export const paste = (event: ClipboardEvent, model: BoardModel) => {
  if (isWriting(event.target)) {
    return
  }
  event.preventDefault()
  const words = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
  const copied = lastCopied()
  if (words === copied?.words) {
    return pasteCards(model, copied.some)
  }
  // The core takes no sign that nobody sees, but a line's end and a tab.
  const text = words.replace(/[^\P{Cc}\n\t]/gu, '')
  if (!text.trim() || pasteDiagram(text, model)) {
    return
  }
  if (text.length > LONGEST) {
    return model.state.setRefused('long')
  }
  model.doing.put({ type: 'text', text }, {})
}
