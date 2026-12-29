import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Box } from '@records/canvas'
import { useWheel } from './use-wheel'
import { type View, viewOf, zoomed } from './view'

export type BoardView = ReturnType<typeof useView>

/** Where each canvas was left, for as long as the window is open. */
const left = new Map<string, View>()

/**
 * The view of a board in `boardRef`, which two fingers or the wheel move, and a pinch, or the wheel with ⌘, ⌃ or the
 * space bar, zooms. A canvas that was open before is where it was left, and any other one is shown whole.
 */
export const useView = (
  id: string,
  boardRef: RefObject<HTMLElement | null>,
  all: Box | undefined,
  isSpace: RefObject<boolean>
) => {
  const [view, setView] = useState<View>(() => left.get(id) ?? { x: 0, y: 0, scale: 1 })
  const [size, setSize] = useState({ width: 0, height: 0 })
  const wasLeft = useRef(left.has(id))
  const first = useRef(all)

  useLayoutEffect(() => {
    const board = boardRef.current!
    const measure = () => {
      const { width, height } = board.getBoundingClientRect()
      setSize({ width, height })
      if (wasLeft.current || width === 0) {
        return
      }
      wasLeft.current = true
      setView(viewOf(first.current ?? { x: 0, y: 0, width: 0, height: 0 }, width, height))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    return () => observer.disconnect()
  }, [boardRef])

  useEffect(() => {
    if (wasLeft.current) {
      left.set(id, view)
    }
  }, [id, view])

  useWheel(boardRef, isSpace, setView)

  /** Shows a box whole, in the middle. */
  const show = useCallback(
    (box?: Box) =>
      setView((view) => {
        const { width, height } = boardRef.current!.getBoundingClientRect()
        return box && width > 0 ? viewOf(box, width, height) : view
      }),
    [boardRef]
  )
  /** Zooms around the middle of the screen. */
  const zoom = useCallback(
    (to: (scale: number) => number) =>
      setView((view) => {
        const { width, height } = boardRef.current!.getBoundingClientRect()
        const middle = { x: width / 2, y: height / 2 }
        return zoomed(view, to(view.scale), middle)
      }),
    [boardRef]
  )
  return { view, setView, size, show, zoom }
}
