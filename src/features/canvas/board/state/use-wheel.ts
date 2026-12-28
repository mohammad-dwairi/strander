import { type Dispatch, type RefObject, type SetStateAction, useEffect } from 'react'

import { type View, zoomed } from './view'

/** A pinch on a trackpad, which WebKit on the Mac tells in events of its own. */
interface GestureEvent extends UIEvent {
  readonly scale: number
  readonly clientX: number
  readonly clientY: number
}

/** Whether the wheel is for the text of a chosen card, which has more of it than fits. */
const canScroll = ({ target, deltaX, deltaY }: WheelEvent) => {
  const content = (target as Element).closest('[data-scrolls]')
  return content !== null && content.scrollHeight > content.clientHeight && Math.abs(deltaY) >= Math.abs(deltaX)
}

/** Moves the view by two fingers or the wheel, and zooms it by a pinch, or by the wheel with ⌘, ⌃ or the space bar. */
export const useWheel = (
  boardRef: RefObject<HTMLElement | null>,
  isSpace: RefObject<boolean>,
  setView: Dispatch<SetStateAction<View>>
) => {
  useEffect(() => {
    const board = boardRef.current!
    const listening = new AbortController()
    // Not passive: the window would zoom or go back a page otherwise.
    const options = { passive: false, signal: listening.signal }
    const pointOf = (event: { clientX: number; clientY: number }) => {
      const { left, top } = board.getBoundingClientRect()
      return { x: event.clientX - left, y: event.clientY - top }
    }
    const onWheel = (event: WheelEvent) => {
      const isZoom = event.metaKey || event.ctrlKey || isSpace.current
      if (!isZoom && canScroll(event)) {
        return
      }
      event.preventDefault()
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
      const x = event.deltaX * unit
      const y = event.deltaY * unit
      if (isZoom) {
        const by = Math.exp(-Math.min(50, Math.max(-50, y)) / 100)
        const at = pointOf(event)
        setView((view) => zoomed(view, view.scale * by, at))
      } else {
        // The Mac turns the wheel sideways itself while ⇧ is held.
        const isTurned = event.shiftKey && x === 0
        setView((view) => ({
          ...view,
          x: view.x - (isTurned ? y : x),
          y: view.y - (isTurned ? 0 : y)
        }))
      }
    }
    /** The scale of the pinch at its last event: each tells it from the start of the pinch on. */
    let before = 1
    const onPinch = (event: Event) => {
      event.preventDefault()
      const { scale, clientX, clientY } = event as GestureEvent
      const by = event.type === 'gesturestart' ? 1 : scale / before
      before = scale
      const at = pointOf({ clientX, clientY })
      setView((view) => zoomed(view, view.scale * by, at))
    }
    board.addEventListener('wheel', onWheel, options)
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
      board.addEventListener(type, onPinch, options)
    }
    return () => listening.abort()
  }, [boardRef, isSpace, setView])
}
