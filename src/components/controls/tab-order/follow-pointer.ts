import type { PointerEvent } from 'react'

/** A place in the window. */
export interface Point {
  readonly x: number
  readonly y: number
}

export interface Followed {
  /** Called at each move of a drag, and when the row scrolls under it. */
  readonly onMove: (at: Point, row: Element) => void
  /** The pointer was let go after a drag. Gives what is to be done once the drag has ended. */
  readonly dropAt: (at: Point, row: Element) => (() => void) | undefined
  /** Called at the end, also when nothing was dragged or it was given up. */
  readonly onEnd: () => void
}

/** How far the pointer goes before a press is a drag, in pixels. */
const SLACK = 5

/** How near to an end of the row the pointer scrolls it, and how far at each frame. */
const EDGE = 24

const SCROLL = 8

/** How far a row scrolls now, with the pointer at a place. */
const stepAt = (row: Element, x: number) => {
  const { left, right } = row.getBoundingClientRect()
  if (x < left + EDGE) {
    return -SCROLL
  }
  return x > right - EDGE ? SCROLL : 0
}

/**
 * Follows the pointer from a press on a tab until it is let go. It listens to the pointer and not to the browser's own
 * drag, which never starts on a button of React Aria. What it gives back ends it.
 */
export const followPointer = (down: PointerEvent<HTMLElement>, { onMove, dropAt, onEnd }: Followed) => {
  const tab = down.currentTarget
  const row = tab.parentElement!
  const { pointerId } = down
  const hadFocus = document.activeElement
  const listening = new AbortController()
  const options = { capture: true, signal: listening.signal }
  const from: Point = { x: down.clientX, y: down.clientY }
  let at = from
  let isDragged = false
  let isEndingPress = false

  const scroll = () => {
    if (listening.signal.aborted) {
      return
    }
    const by = stepAt(row, at.x)
    const before = row.scrollLeft
    if (by) {
      row.scrollLeft += by
    }
    if (row.scrollLeft !== before) {
      onMove(at, row)
    }
    requestAnimationFrame(scroll)
  }
  const begin = () => {
    isDragged = true
    // The press ends here, so that letting go does not open the tab.
    isEndingPress = true
    tab.dispatchEvent(new window.PointerEvent('pointercancel', { bubbles: true, pointerId }))
    isEndingPress = false
    // The pointer is heard outside the window too.
    tab.setPointerCapture?.(pointerId)
    requestAnimationFrame(scroll)
  }
  const end = () => {
    listening.abort()
    onEnd()
    // It stays where the person was, such as in a terminal.
    if (isDragged && hadFocus instanceof HTMLElement && hadFocus.isConnected) {
      hadFocus.focus()
    }
  }

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== pointerId) {
        return
      }
      at = { x: event.clientX, y: event.clientY }
      const isFar = Math.hypot(at.x - from.x, at.y - from.y) >= SLACK
      if (!isDragged && isFar) {
        begin()
      }
      if (isDragged) {
        onMove(at, row)
      }
    },
    options
  )
  window.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerId === pointerId) {
        const drop = isDragged ? dropAt(at, row) : undefined
        end()
        drop?.()
      }
    },
    options
  )
  window.addEventListener(
    'pointercancel',
    () => {
      if (!isEndingPress) {
        end()
      }
    },
    options
  )
  window.addEventListener(
    'keydown',
    (event) => {
      if (!isDragged || event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      end()
    },
    options
  )
  return () => listening.abort()
}
