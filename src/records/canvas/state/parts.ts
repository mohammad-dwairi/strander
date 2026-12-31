import type { Canvas } from '@ipc/types/canvas'
import type { CanvasNode } from '@ipc/types/canvas-node'
import { boundsOf, type Box, GRID, type Point } from '../geometry'
import { withContents } from './change-nodes'
import { move, shifted } from './move'
import { placed } from './new-node'

export type Ids = ReadonlySet<string>

/** Nodes and the lines between them: all of a canvas, or some that are not on one yet. */
export type Parts = Pick<Canvas, 'nodes' | 'edges'>

export const hasNode = ({ nodes }: Parts, id: string) => nodes.some((node) => node.id === id)

/** Some of a canvas: its chosen nodes with what lies in them, and the lines between these. */
export const pick = (canvas: Parts, ids: Ids): Parts => {
  const all = withContents(canvas.nodes, ids)
  return {
    nodes: canvas.nodes.filter(({ id }) => all.has(id)),
    edges: canvas.edges.filter(({ fromNode, toNode }) => all.has(fromNode) && all.has(toNode))
  }
}

/** The same again, with ids of its own. */
export const copyOf = (some: Parts, by: Point, newId: () => string): Parts => {
  const ids = new Map(some.nodes.map(({ id }) => [id, newId()]))
  return {
    nodes: some.nodes.map((node) => placed({ ...node, id: ids.get(node.id)! }, { x: node.x + by.x, y: node.y + by.y })),
    edges: some.edges.map((edge) => ({
      ...edge,
      bends: shifted(edge.bends, by),
      id: newId(),
      fromNode: ids.get(edge.fromNode)!,
      toNode: ids.get(edge.toNode)!
    }))
  }
}

/** Puts some of a canvas into another one, which has none of its ids. */
export const join = (canvas: Canvas, some: Parts): Canvas => ({
  ...canvas,
  nodes: [...canvas.nodes, ...some.nodes],
  edges: [...canvas.edges, ...some.edges]
})

/** The same with the upper left corner of all of it at a point. */
export const movedTo = (some: Parts, to: Point): Parts => {
  const { x, y } = boundsOf(some.nodes) ?? to
  return move(some, new Set(some.nodes.map(({ id }) => id)), { x: to.x - x, y: to.y - y })
}

/** The box of a group around some nodes, with a margin that keeps its name off them. */
export const around = (nodes: readonly CanvasNode[]): Box | undefined => {
  const bounds = boundsOf(nodes)
  // The name of an item stands above its card.
  const isNamed = nodes.some((node) => node.type === 'item')
  const top = isNamed ? 2 * GRID : GRID
  return (
    bounds && {
      x: bounds.x - GRID,
      y: bounds.y - top,
      width: bounds.width + 2 * GRID,
      height: bounds.height + top + GRID
    }
  )
}
