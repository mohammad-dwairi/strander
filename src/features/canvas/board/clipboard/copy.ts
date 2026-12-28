import type { ClipboardEvent } from 'react'

import type { CanvasNode } from '@ipc/types/canvas-node'
import { pick } from '@records/canvas'
import { isWriting } from '../board-elements'
import type { BoardModel } from '../state/board-model'
import type { BoardState } from '../state/use-board-state'
import { rememberCopied } from './last-copied'

/** What a node says, for any other place that it is pasted into. */
const wordsOf = (node: CanvasNode, itemOf: BoardState['itemOf']) => {
  switch (node.type) {
    case 'text':
    case 'page':
      return node.text
    case 'group':
      return node.label
    case 'shape':
      return [node.name, ...node.fields, ...node.methods].join('\n')
    default:
      return itemOf(node)?.title
  }
}

/** Copies the cards that are selected, or cuts them out. */
export const copy = (event: ClipboardEvent, { state, doing }: BoardModel, isCut: boolean) => {
  const { saved, selected, selectedNodes, itemOf } = state
  if (isWriting(event.target) || selectedNodes.length === 0) {
    return
  }
  event.preventDefault()
  const some = pick(saved, selected)
  const words =
    some.nodes
      .map((node) => wordsOf(node, itemOf))
      .filter(Boolean)
      .join('\n\n') || 'Card'
  rememberCopied({ words, some })
  event.clipboardData.setData('text/plain', words)
  if (isCut) {
    doing.removeAll()
  }
}
