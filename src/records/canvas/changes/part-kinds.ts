import type { EndSign } from '@ipc/types/end-sign'
import type { LineEnd } from '@ipc/types/line-end'
import type { NewPart } from '@ipc/types/new-part'
import type { PartChange } from '@ipc/types/part-change'
import type { PartColor } from '@ipc/types/part-color'
import type { PartKind } from '@ipc/types/part-kind'
import type { Shape } from '@ipc/types/shape'
import { hasRows } from '../shapes'
import { ChangeError } from './change-error'

export const colourOf = (color: PartColor) => (color === 'none' ? null : color)

export const ends: Readonly<Record<EndSign, LineEnd>> = {
  none: 'none',
  arrow: 'arrow',
  open: 'open',
  triangle: 'triangle',
  diamond: 'diamond',
  hollow_diamond: 'hollowDiamond',
  one: 'one',
  zero_or_one: 'zeroOrOne',
  one_or_more: 'oneOrMore',
  zero_or_more: 'zeroOrMore'
}

export type PlainKind = 'card' | 'page' | 'item' | 'group'

/** Whether a part is no shape of a diagram. */
export const isPlain = (kind: PartKind): kind is PlainKind => ['card', 'page', 'item', 'group'].includes(kind)

export const shapeOf = (kind: Exclude<PartKind, PlainKind>): Shape =>
  kind === 'table' ? 'entity' : kind === 'use_case' ? 'useCase' : kind

/** What only some shapes have, or why this one has it not. */
export const rowsOf = (shape: Shape, { stereotype, fields, methods }: NewPart | PartChange) => {
  if (fields && !hasRows(shape)) {
    throw new ChangeError('Only a class and a table have `fields`.')
  }
  if (methods && shape !== 'class') {
    throw new ChangeError('Only a class has `methods`.')
  }
  if (stereotype && shape !== 'class') {
    throw new ChangeError('Only a class has a `stereotype`.')
  }
  return {
    ...(stereotype != null && { stereotype }),
    ...(fields && { fields }),
    ...(methods && { methods })
  }
}

/** Refuses the rows of a class or a table for any other part. */
export const refuseRows = ({ fields, methods, stereotype }: NewPart | PartChange) => {
  if (fields || methods || stereotype) {
    throw new ChangeError('Only a class and a table have rows.')
  }
}
