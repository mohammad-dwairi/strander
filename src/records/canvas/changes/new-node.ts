import { wrapped } from '@components/diagram-text'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { NewPart } from '@ipc/types/new-part'
import { GRID } from '../geometry'
import { fitted } from '../shapes'
import { emptyShape, firstSize } from '../state'
import { ChangeError } from './change-error'
import { colourOf, isPlain, refuseRows, rowsOf, shapeOf } from './part-kinds'

/** The size of a card that shows its text whole, unless it is long: then it scrolls, as one of the person does. */
const cardSize = (text: string) => {
  const width = text.length > 160 ? 380 : firstSize.text.width
  const { height } = wrapped(text, width - 44)
  const high = Math.ceil((height * 1.25 + 32) / GRID) * GRID
  return { width, height: Math.min(600, Math.max(80, high)) }
}

/** Refuses what only a part of another kind has. */
const refuseOfOthers = ({ kind, around, paper, item }: NewPart) => {
  if (around && kind !== 'group') {
    throw new ChangeError('Only a group is drawn `around` others.')
  }
  if (paper && kind !== 'page') {
    throw new ChangeError('Only a page has `paper`.')
  }
  if (item && kind !== 'item') {
    throw new ChangeError('Only a part of the kind “item” shows an `item`.')
  }
}

/** A part that is new on a canvas, at no place yet. */
export const nodeOf = (part: NewPart, id: string): CanvasNode => {
  const { kind, text } = part
  const base = { id, x: 0, y: 0, colour: colourOf(part.color ?? 'none') }
  const words = text ?? ''
  refuseOfOthers(part)
  if (!isPlain(kind)) {
    const shape = shapeOf(kind)
    const own = {
      ...emptyShape(shape),
      name: words,
      ...rowsOf(shape, part)
    }
    return { ...base, ...own, ...fitted(own) }
  }
  refuseRows(part)
  switch (kind) {
    case 'card':
      return { type: 'text', ...base, ...cardSize(words), text: words }
    case 'page':
      return {
        type: 'page',
        ...base,
        ...firstSize.page,
        paper: part.paper ?? 'dark',
        text: words
      }
    case 'group':
      return { type: 'group', ...base, ...firstSize.group, label: words }
    case 'item':
      if (!part.item) {
        throw new ChangeError('A part of the kind “item” names its `item`.')
      }
      return {
        type: 'item',
        ...base,
        ...firstSize.item,
        itemId: part.item
      }
  }
}
