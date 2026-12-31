import type { Canvas } from '@ipc/types/canvas'
import type { PartChange } from '@ipc/types/part-change'
import { toGrid } from '../geometry'
import { leastSize, move, putNode, toFront, withContents } from '../state'

/** Gives a part the place and the size that were asked for, as a drag of a person does. What is not asked for stays. */
export const placedAs = (canvas: Canvas, to: PartChange): Canvas => {
  const node = canvas.nodes.find(({ id }) => id === to.id)!
  const ids = new Set([to.id])
  let next = canvas
  if (to.x != null || to.y != null) {
    next = move(next, withContents(next.nodes, ids), {
      x: to.x == null ? 0 : toGrid(to.x) - node.x,
      y: to.y == null ? 0 : toGrid(to.y) - node.y
    })
  }
  if (to.width != null || to.height != null) {
    const least = leastSize(node)
    next = putNode(next, to.id, {
      width: to.width == null ? node.width : Math.max(least.x, toGrid(to.width)),
      height: to.height == null ? node.height : Math.max(least.y, toGrid(to.height))
    })
  }
  return to.to_front ? toFront(next, ids) : next
}
