import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Shape } from '@ipc/types/shape'
import type { Side } from '@ipc/types/side'
import { nearestSides } from '../geometry'

export const lineBetween = (
  id: string,
  [fromNode, fromSide]: readonly [string, Side],
  [toNode, toSide]: readonly [string, Side]
): CanvasEdge => ({
  id,
  fromNode,
  fromSide,
  fromEnd: 'none',
  toNode,
  toSide,
  toEnd: 'arrow',
  colour: null,
  label: '',
  style: 'solid',
  fromLabel: '',
  toLabel: '',
  bends: []
})

/** What a new line between two nodes says first: a reference between two tables, and an association between classes. */
export const usualEnds = (from?: CanvasNode, to?: CanvasNode): Pick<CanvasEdge, 'fromEnd' | 'toEnd'> => {
  const are = (shape: Shape) => [from, to].every((node) => node?.type === 'shape' && node.shape === shape)
  if (are('entity')) {
    return { fromEnd: 'one', toEnd: 'zeroOrMore' }
  }
  return { fromEnd: 'none', toEnd: are('class') ? 'open' : 'arrow' }
}

/** A new line from a side of one node to a side of another, with the ends that are usual between these. */
export const newLine = (
  id: string,
  [from, fromSide]: readonly [CanvasNode, Side],
  [to, toSide]: readonly [CanvasNode, Side]
): CanvasEdge => ({ ...lineBetween(id, [from.id, fromSide], [to.id, toSide]), ...usualEnds(from, to) })

/** A new line between the nearest sides of two nodes. */
export const nearestLine = (id: string, from: CanvasNode, to: CanvasNode) => {
  const [fromSide, toSide] = nearestSides(from, to)
  return newLine(id, [from, fromSide], [to, toSide])
}
