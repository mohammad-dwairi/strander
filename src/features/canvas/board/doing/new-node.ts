import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Paper } from '@ipc/types/paper'
import type { Side } from '@ipc/types/side'
import {
  type Box,
  type emptyShape,
  firstSize,
  fitted,
  freeSpot,
  GRID,
  leastSize,
  openSpot,
  placed,
  type Point,
  pointOn,
  toGrid
} from '@records/canvas'

/** What a new node says, which has neither a place nor a size yet. */
export type NewNode =
  | { type: 'text'; text: string }
  | { type: 'page'; text: string; paper: Paper }
  | { type: 'item'; itemId: string }
  | { type: 'group'; label: string }
  | ReturnType<typeof emptyShape>

/** How large a new node is: as it was drawn, but never too small for what it is. */
const sizeOf = (node: NewNode, box?: Box) => {
  const first = node.type === 'shape' ? fitted(node) : firstSize[node.type]
  if (!box) {
    return { width: first.width, height: first.height }
  }
  const least = node.type === 'shape' ? { x: first.width, y: first.height } : leastSize(node)
  return { width: Math.max(least.x, toGrid(box.width)), height: Math.max(least.y, toGrid(box.height)) }
}

export interface PlaceOfNew {
  readonly at?: Point
  readonly box?: Box
  /** The side of the node at which a loose line ends. */
  readonly side?: Side
}

/** A new node with its size and its place: where it was drawn, around a point, or anywhere that is free and in sight. */
export const newNode = (
  id: string,
  node: NewNode,
  { at, box, side }: PlaceOfNew,
  nodes: readonly CanvasNode[],
  seen: Box
) => {
  const { width, height } = sizeOf(node, box)
  const spotOf = () => {
    if (box) {
      return { x: toGrid(box.x), y: toGrid(box.y) }
    }
    if (!at) {
      // The start of a page has to be in sight, and it can go on below.
      return openSpot(nodes, { width, height: Math.min(height, toGrid(seen.height * 0.7)) }, seen)
    }
    const meets = side
      ? pointOn({ x: 0, y: 0, width, height }, side)
      : // A page starts at the pointer, because all of it is seldom in sight.
        { x: width / 2, y: node.type === 'page' ? 2 * GRID : height / 2 }
    return freeSpot(nodes, { x: toGrid(at.x - meets.x), y: toGrid(at.y - meets.y) })
  }
  return placed({ ...node, id, ...spotOf(), width, height, colour: null })
}
