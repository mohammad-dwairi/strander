import { useRef, useState } from 'react'

import { namedIn, useGlide } from '@components/motion'
import { keepPageLayout, type PageLayout, type PartId, usePageLayout } from '@records/workspace'

/** What is dragged, and how the page would be if it was let go now. */
export interface Drag {
  readonly id: PartId
  readonly layout: PageLayout
  /** Whether the pointer is over the bar, which takes a part off the page. */
  readonly isOverTray: boolean
}

/** The parts on a board, but for the one that the pointer holds. */
const cellsOf = (board: HTMLElement | null) =>
  new Map([...namedIn(board, 'part')].filter(([, cell]) => !cell.dataset.held))

export type Arranged = ReturnType<typeof useArranged>

/** The parts of the page as they stand now, also while one of them is dragged, and what changes them. */
export const useArranged = (workspaceId: string, isHome: boolean) => {
  const kept = usePageLayout(workspaceId, isHome)
  const [drag, setDrag] = useState<Drag>()
  const board = useRef<HTMLDivElement>(null)
  // Each part glides from where it was before the last change, once the page is drawn with it.
  const note = useGlide(() => cellsOf(board.current))
  return {
    board,
    layout: drag?.layout ?? kept,
    drag,
    showDrag: (next?: Drag) => {
      note()
      setDrag(next)
    },
    /** Keeps a layout, or without one that the page is as it was at the start. */
    change: (layout?: PageLayout) => {
      note()
      keepPageLayout(workspaceId, layout)
    }
  }
}
