import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { followPointer, type Point } from './follow-pointer'
import { spotAt, type TabDrop, type TabOrderProps } from './tab-order'

/** A tab under the pointer. */
export interface Drag extends Point {
  readonly id: string
  readonly drop?: TabDrop
}

interface TabDragOptions extends Pick<TabOrderProps, 'tabs' | 'dropAt'> {
  /** The same as that of the row, with where the pointer let the tab go. */
  readonly onMove: (id: string, beforeId: string | null, at: Point) => void
}

/** The tab that is dragged now, and what starts a drag. */
export const useTabDrag = ({ tabs, onMove, dropAt }: TabDragOptions) => {
  const [drag, setDrag] = useState<Drag>()
  // A tab can come or go while another is dragged.
  const latest = useRef({ tabs, onMove, dropAt })
  const stop = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    latest.current = { tabs, onMove, dropAt }
  }, [tabs, onMove, dropAt])
  useEffect(() => () => stop.current?.(), [])

  /** What a drop does at a place: outside of the row first, and then in it. */
  const dropOf = (id: string, at: Point, row: Element): TabDrop | undefined => {
    const { tabs, onMove, dropAt } = latest.current
    const across = dropAt?.(id, at, row)
    if (across) {
      return across
    }
    const ids = tabs.map((tab) => tab.id)
    const spot = spotAt(row, ids, id, at)
    return spot && { line: spot.line, onDrop: () => onMove(id, spot.beforeId, at) }
  }
  return {
    drag,
    startDrag: (id: string, down: PointerEvent<HTMLElement>) => {
      stop.current?.()
      stop.current = followPointer(down, {
        onMove: (at, row) => setDrag({ id, ...at, drop: dropOf(id, at, row) }),
        dropAt: (at, row) => dropOf(id, at, row)?.onDrop,
        onEnd: () => setDrag(undefined)
      })
    }
  }
}
