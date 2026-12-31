/** How near to the top or the bottom of the page the pointer scrolls it, and how far at each frame. */
const EDGE = 60

const STEP = 9

/** Scrolls while the pointer is near an edge. Says whether it went anywhere. */
export const scrollNear = (scroller: Element, y: number) => {
  const { top, bottom } = scroller.getBoundingClientRect()
  const before = scroller.scrollTop
  if (y < top + EDGE) {
    scroller.scrollTop -= STEP
  } else if (y > bottom - EDGE) {
    scroller.scrollTop += STEP
  }
  return scroller.scrollTop !== before
}
