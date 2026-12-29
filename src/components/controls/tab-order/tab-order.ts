import type { KeyboardEvent, ReactNode } from 'react'

export interface TabInOrder {
  readonly id: string
  readonly name: string
}

export interface TabOrderProps {
  /** The tabs of the row that can change places, in their order. */
  readonly tabs: readonly TabInOrder[]
  /** Puts a tab before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void
  /** What else the menu of a tab has: what stands before the moves, and what stands after them. */
  readonly menuStart?: (id: string) => ReactNode
  readonly menuEnd: (id: string) => ReactNode
  /** Is told before the menu opens, which takes the focus. */
  readonly onMenu?: () => void
  /** Where a tab goes that is dropped outside of its row, before what the row says of that point. */
  readonly dropAt?: (id: string, at: { readonly x: number; readonly y: number }, row: Element) => TabDrop | undefined
  /** Another key on a tab. Says whether it did something. */
  readonly onKey?: (event: KeyboardEvent, id: string) => boolean
}

interface Line {
  readonly left: number
  readonly top: number
  readonly height: number
}

/** What a drop does at a point, and what shows it: a line between two tabs, or the area that the tab gets. */
export interface TabDrop {
  readonly line?: Line
  readonly area?: Line & { readonly width: number }
  readonly onDrop: () => void
}

/** Where a drop goes to, and the line that shows it. */
interface Spot {
  readonly beforeId: string | null
  readonly line: Line
}

/** How near to the row a drop has to be, over and under it. */
export const NEAR = 40

/** The tabs that are in sight. One that finds no room in its row has no place that a drop could be near to. */
const tabsIn = (row: Element) => [...row.querySelectorAll<HTMLElement>('[data-tab]:not([data-hidden])')]

/** Where a drop at a point goes to, or nothing when it is far from the row or would change nothing. */
export const spotAt = (
  row: Element,
  tabs: readonly string[],
  id: string,
  { x, y }: { readonly x: number; readonly y: number }
): Spot | undefined => {
  const { top, bottom } = row.getBoundingClientRect()
  if (y < top - NEAR || y > bottom + NEAR) {
    return
  }
  const found = tabsIn(row).map((tab) => {
    const box = tab.getBoundingClientRect()
    const isOpen = tab.dataset.open !== undefined
    const distance = Math.max(box.left - x, x - box.right, 0)
    // The open one can lie over others, at an end of the row.
    return {
      id: tab.dataset.tab!,
      box,
      distance: isOpen ? distance - 1 : distance
    }
  })
  if (found.length === 0) {
    return
  }
  const { id: besideId, box } = found.reduce((nearest, tab) => (tab.distance < nearest.distance ? tab : nearest))
  const isBefore = x < box.left + box.width / 2
  const at = tabs.indexOf(besideId)
  const from = tabs.indexOf(id)
  const to = isBefore ? at : at + 1
  // One that comes from another row is between any two.
  const isThere = from >= 0 && (to === from || to === from + 1)
  if (at < 0 || isThere) {
    return
  }
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return {
    beforeId: tabs[to] ?? null,
    line: {
      left: isBefore ? box.left - gap / 2 : box.right + gap / 2,
      top: box.top,
      height: box.height
    }
  }
}
