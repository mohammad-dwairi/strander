import { useRef, useState } from 'react'

import { namedIn, useGlide } from '@components/motion'
import { keepPageLayout, type PageLayout, type PartId, type Spot, usePageLayout } from '@records/workspace'
import type { Box } from './spot'

/** Where a part would go if it was let go now. */
export interface Target {
  readonly spot: Spot
  /** How many would share the row then. */
  readonly sharing: number
  /** Where the line is drawn that shows it, on the board. A page with nothing on it needs none. */
  readonly line?: Box
}

/** What is dragged. */
export interface Drag {
  readonly id: PartId
  /** Nothing where letting go would leave the page as it is. */
  readonly target?: Target
  /** Whether the pointer is over the bar, which takes a part off the page. */
  readonly isOverTray: boolean
}

/** The parts on a board, but for the one that the pointer holds. */
const cellsOf = (board: HTMLElement | null) =>
  new Map([...namedIn(board, 'part')].filter(([, cell]) => !cell.dataset.held))

export type Arranged = ReturnType<typeof useArranged>

/** The parts of the page as they stand now, which of them is dragged and where to, and what changes them. */
export const useArranged = (workspaceId: string, isHome: boolean) => {
  const layout = usePageLayout(workspaceId, isHome)
  const [drag, setDrag] = useState<Drag>()
  const board = useRef<HTMLDivElement>(null)
  // Each part glides from where it was before the last change, once the page is drawn with it.
  const note = useGlide(() => cellsOf(board.current))
  return {
    board,
    layout,
    drag,
    showDrag: setDrag,
    /** Keeps a layout, or without one that the page is as it was at the start. */
    change: (layout?: PageLayout) => {
      note()
      keepPageLayout(workspaceId, layout)
    }
  }
}
