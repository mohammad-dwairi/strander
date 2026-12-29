import type { Canvas } from '@ipc/types/canvas'
import type { CanvasNode } from '@ipc/types/canvas-node'
import {
  boundsOf,
  type Box,
  boxBetween,
  curveBetween,
  doTouch,
  endsOf,
  GRID,
  isWithin,
  type Point,
  toGrid
} from '../../geometry'
import { hasRoomFor, join, move, openSpot, type Parts } from '../../state'
import { ChangeError } from '../change-error'

/** Where the lines run, as boxes, one from each point of a line to its next. */
const linesOf = ({ nodes, edges }: Canvas): Box[] => {
  const boxes = new Map(nodes.map((node) => [node.id, node]))
  return edges.flatMap((edge) => {
    const { from, to } = endsOf(edge, boxes.get(edge.fromNode)!, boxes.get(edge.toNode)!)
    const between = edge.bends.length ? edge.bends : [curveBetween(from, to).middle]
    const points = [from.point, ...between, to.point]
    return points.slice(1).map((point, at) => boxBetween(points[at], point))
  })
}

/** Where new things go: beside what they are joined to when there is room, and else below everything. */
const spotFor = (canvas: Canvas, box: Box, beside?: CanvasNode): Point => {
  const { nodes } = canvas
  const all = boundsOf(nodes)
  if (!all) {
    return { x: 0, y: 0 }
  }
  if (beside) {
    const far = { x: box.width + 12 * GRID, y: box.height + 12 * GRID }
    const seen = {
      x: beside.x - far.x,
      y: beside.y - far.y,
      width: beside.width + 2 * far.x,
      height: beside.height + 2 * far.y
    }
    const spot = openSpot(nodes, box, seen, linesOf(canvas))
    const put = { ...box, ...spot }
    // With no room, that is a place in the middle, over others.
    if (!nodes.some((node) => doTouch(put, node) && node.type !== 'group')) {
      return spot
    }
  }
  return { x: toGrid(all.x), y: toGrid(all.y + all.height) + 4 * GRID }
}

/** Puts new things where there is room for them, beside what they are joined to if they can be. */
export const put = (canvas: Canvas, some: Parts, beside?: CanvasNode): Canvas => {
  if (some.nodes.length === 0) {
    return canvas
  }
  if (!hasRoomFor(canvas, some)) {
    throw new ChangeError(
      'This canvas has no room for all of it. A canvas holds 500 parts, 1000 lines and 200000 characters.'
    )
  }
  const box = boundsOf(some.nodes)!
  const spot = spotFor(canvas, box, beside)
  const ids = new Set(some.nodes.map(({ id }) => id))
  const by = { x: Math.round(spot.x - box.x), y: Math.round(spot.y - box.y) }
  return join(canvas, move(some, ids, by))
}

/** Puts new things into a group that is there, below what is in it, and makes it and those around it large enough. */
export const putInto = (canvas: Canvas, some: Parts, groupId: string): Canvas => {
  const group = canvas.nodes.find(({ id }) => id === groupId)!
  const inside = canvas.nodes.filter((node) => node !== group && isWithin(node, group))
  const box = boundsOf(some.nodes)!
  const below = boundsOf(inside)
  const spot = {
    x: group.x + 2 * GRID,
    y: (below ? below.y + below.height : group.y + GRID) + GRID
  }
  const ids = new Set(some.nodes.map(({ id }) => id))
  const moved = move(some, ids, {
    x: Math.round(spot.x - box.x),
    y: Math.round(spot.y - box.y)
  })
  const outer = canvas.nodes.filter((node) => node.type === 'group' && node !== group && isWithin(group, node))
  const to = { ...box, ...spot }
  const nodes = [group, ...outer].reduce<readonly CanvasNode[]>(
    (nodes, { id }) =>
      nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              width: Math.max(node.width, to.x + to.width + 2 * GRID - node.x),
              height: Math.max(node.height, to.y + to.height + 2 * GRID - node.y)
            }
          : node
      ),
    canvas.nodes
  )
  return join({ ...canvas, nodes: [...nodes] }, moved)
}
