import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Shape } from '@ipc/types/shape'
import type { Box, Point } from '../geometry'
import { LARGEST, LEAST } from '../shapes'
import { FARTHEST } from './limits'

export const isGroup = (node: CanvasNode) => node.type === 'group'

/** The size that a node has first, and the one that it keeps at least. */
export const firstSize = {
  text: { width: 260, height: 80 },
  /** As high and wide as a sheet of A4. It gets higher with its text. */
  page: { width: 760, height: 1080 },
  item: { width: 400, height: 400 },
  group: { width: 400, height: 300 }
} as const

export const leastSize = ({ type }: Pick<CanvasNode, 'type'>): Point =>
  type === 'shape' ? { x: LEAST, y: LEAST } : type === 'page' ? { x: 320, y: 200 } : { x: 80, y: 40 }

/** A shape without words. */
export const emptyShape = (shape: Shape) => ({
  type: 'shape' as const,
  shape,
  name: '',
  stereotype: '',
  fields: [] as string[],
  methods: [] as string[]
})

export const place = (value: number) => Math.round(Math.min(FARTHEST, Math.max(-FARTHEST, value)))

const extent = (value: number) => Math.round(Math.min(LARGEST, Math.max(LEAST, value)))

/** A node with another place or size, as near to these as the core takes them. */
export const placed = <Node extends CanvasNode>(node: Node, box: Partial<Box> = {}) => {
  const whole = { ...node, ...box }
  return {
    ...whole,
    x: place(whole.x),
    y: place(whole.y),
    width: extent(whole.width),
    height: extent(whole.height)
  }
}
