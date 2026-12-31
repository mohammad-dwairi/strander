/** A place in the window, or a way in it. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** How far the pointer goes until a press is a drag, in pixels. */
const SLACK = 4

interface Tracked {
  /** Called at each move of a drag, with the way from where the pointer was pressed. */
  readonly onMove: (event: PointerEvent, by: Point) => void
  /** The pointer was let go after a drag. */
  readonly onDrop?: (event: PointerEvent) => void
  /** The pointer was let go where it was pressed. */
  readonly onPress?: (event: PointerEvent) => void
  /** Called after either, and when the drag was given up with Escape or by the system. */
  readonly onEnd?: () => void
}

/** Follows the pointer from a press until it is let go, wherever it goes. Only one press is followed at a time. */
export const track = (
  start: { readonly clientX: number; readonly clientY: number },
  { onMove, onDrop, onPress, onEnd }: Tracked
) => {
  let isDrag = false
  const listening = new AbortController()
  const options = { signal: listening.signal, capture: true }
  const end = () => {
    listening.abort()
    onEnd?.()
  }
  window.addEventListener(
    'pointermove',
    (event) => {
      // The button was let go where the window does not hear of it.
      if (event.buttons === 0) {
        return end()
      }
      const by = {
        x: event.clientX - start.clientX,
        y: event.clientY - start.clientY
      }
      isDrag ||= Math.hypot(by.x, by.y) >= SLACK
      if (isDrag) {
        onMove(event, by)
      }
    },
    options
  )
  window.addEventListener(
    'pointerup',
    (event) => {
      ;(isDrag ? onDrop : onPress)?.(event)
      end()
    },
    options
  )
  window.addEventListener('pointercancel', end, options)
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      end()
    },
    options
  )
}
