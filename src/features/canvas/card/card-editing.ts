import type { Point } from '@records/canvas'
import type { ShapePart } from './shape-content'

/** Takes what is typed in a node, while it is written. */
export interface CardEditing {
  readonly onText: (text: string, part?: ShapePart) => void
  /** How long its text can be. */
  readonly most: number
  /** Where on the screen it was pressed for it, if it was. */
  readonly at?: Point
}
