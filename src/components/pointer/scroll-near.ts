import type { Point } from './track'

interface Edge {
  /** How near to an edge the pointer scrolls, in pixels. */
  readonly near: number
  /** How far it scrolls at each frame. */
  readonly step: number
}

/** Scrolls towards the edge that the pointer is near, without an `x` only up and down. Says whether it went anywhere. */
export const scrollNear = (
  scroller: Element,
  { x, y }: Pick<Point, 'y'> & Partial<Point>,
  { near, step }: Edge
) => {
  const { left, right, top, bottom } = scroller.getBoundingClientRect()
  const { scrollLeft, scrollTop } = scroller
  if (y < top + near) {
    scroller.scrollTop -= step
  } else if (y > bottom - near) {
    scroller.scrollTop += step
  }
  if (x !== undefined && x < left + near) {
    scroller.scrollLeft -= step
  } else if (x !== undefined && x > right - near) {
    scroller.scrollLeft += step
  }
  return scroller.scrollLeft !== scrollLeft || scroller.scrollTop !== scrollTop
}
