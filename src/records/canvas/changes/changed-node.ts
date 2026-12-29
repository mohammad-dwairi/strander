import type { CanvasNode } from '@ipc/types/canvas-node'
import type { PartChange } from '@ipc/types/part-change'
import { hasRows } from '../shapes'
import { grown } from '../state'
import { ChangeError } from './change-error'
import { colourOf, isPlain, refuseRows, rowsOf, shapeOf } from './part-kinds'

const changedShape = (node: Extract<CanvasNode, { type: 'shape' }>, to: PartChange): CanvasNode => {
  const { kind, text } = to
  if (kind && isPlain(kind)) {
    throw new ChangeError('A shape can only become another shape.')
  }
  const shape = kind ? shapeOf(kind) : node.shape
  const isRowed = hasRows(shape)
  const own: CanvasNode = {
    ...node,
    shape,
    ...(text != null && { name: text }),
    // What the new shape cannot show goes with the old one.
    ...(!isRowed && { fields: [] }),
    ...(shape !== 'class' && { methods: [], stereotype: '' }),
    ...rowsOf(shape, to)
  }
  return grown(own)
}

/** A part with other words, another colour or another kind. */
export const changedNode = (node: CanvasNode, to: PartChange): CanvasNode => {
  const { text, color } = to
  const next = { ...node, ...(color && { colour: colourOf(color) }) }
  if (to.paper) {
    if (next.type !== 'page') {
      throw new ChangeError('Only a page has `paper`.')
    }
    next.paper = to.paper
  }
  if (next.type === 'shape') {
    return changedShape(next, to)
  }
  if (to.kind) {
    throw new ChangeError('Only a shape can become another one.')
  }
  refuseRows(to)
  if (text == null) {
    return next
  }
  switch (next.type) {
    case 'group':
      return { ...next, label: text }
    case 'item':
      throw new ChangeError('This part shows an item, whose text is changed there.')
    default:
      return { ...next, text }
  }
}
