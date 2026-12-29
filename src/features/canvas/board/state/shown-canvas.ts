import type { Canvas } from '@ipc/types/canvas'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ItemSummary } from '@ipc/types/item-summary'
import { type Box, doTouch, type Ids, shiftsOf } from '@records/canvas'
import type { BoardView } from './use-view'
import { inSight } from './view'

/** What is asked again and again of the canvas on screen, and of what is selected there. */
export const shownCanvas = (
  canvas: Canvas,
  chosen: Ids,
  items: readonly ItemSummary[],
  { view, size }: Pick<BoardView, 'view' | 'size'>
) => {
  const { nodes, edges } = canvas
  // What was undone, or deleted elsewhere, is not chosen any more.
  const selected: Ids = new Set([...nodes, ...edges].map(({ id }) => id).filter((id) => chosen.has(id)))
  const seen = inSight(view, size)
  const nearby = {
    x: seen.x - seen.width / 4,
    y: seen.y - seen.height / 4,
    width: seen.width * 1.5,
    height: seen.height * 1.5
  }
  return {
    canvas,
    nodes,
    edges,
    byId: new Map(nodes.map((node) => [node.id, node])),
    shifts: shiftsOf(canvas),
    selected,
    selectedNodes: nodes.filter(({ id }) => selected.has(id)),
    /** The item that a card shows. */
    itemOf: (node?: CanvasNode) => (node?.type === 'item' ? items.find(({ id }) => id === node.itemId) : undefined),
    /** The part of the board that is on screen. */
    seen,
    /** Whether something is on screen or near to it. */
    isSeen: (box: Box) => size.width === 0 || doTouch(box, nearby)
  }
}
