import type { Canvas } from '@ipc/types/canvas'
import type { Side } from '@ipc/types/side'
import type { Box, Guide, Point } from '@records/canvas'

/** The end of a line that is dragged, and the one that stays. */
export interface LooseLine {
  readonly from: { readonly id: string; readonly side: Side }
  readonly to: Point
  /** The node that the pointer is on, and the side that is nearest. */
  readonly over?: { readonly id: string; readonly side: Side }
  /** A line that is there already, and which end of it is dragged. */
  readonly edge?: { readonly id: string; readonly end: 'from' | 'to' }
}

/** What is on screen while the pointer drags. Nothing of it is kept until it is let go. */
export interface Live {
  readonly canvas?: Canvas
  readonly guides?: readonly Guide[]
  readonly frame?: Box
  readonly line?: LooseLine
  readonly isPanning?: boolean
}

/** Nothing is dragged. */
export const still: Live = {}

/** Where something new goes, and the loose line that it is joined to. */
export interface Spot {
  /** Anywhere that is free and in sight when it is not said. */
  readonly at?: Point
  /** How large it was drawn, for what is not as large as it is made. */
  readonly box?: Box
  readonly line?: LooseLine
}
