import { useCallback, useLayoutEffect, useRef } from 'react'

/** What scrolls a screen that is higher than the window. It is `scroller` that goes on its element. */
export const useScroller = (at: number, isFromAfter: boolean, goTo: (to: number, isFromAfter?: boolean) => void) => {
  const scroller = useRef<HTMLDivElement>(null)
  // Back into a long one leads to its end, where the person came from.
  useLayoutEffect(() => {
    const element = scroller.current
    if (element && isFromAfter) {
      element.scrollTop = element.scrollHeight
    }
  }, [at, isFromAfter])
  /** Scrolls while there is more of this screen, and goes on to the next one after that. */
  const move = useCallback(
    (by: number, isHeld: boolean) => {
      const element = scroller.current
      if (!element) {
        return
      }
      const { scrollTop, scrollHeight, clientHeight } = element
      const left = by > 0 ? scrollHeight - clientHeight - scrollTop : scrollTop
      if (left > 2) {
        const isCalm = matchMedia?.('(prefers-reduced-motion: reduce)').matches
        const behavior = isCalm || isHeld ? 'instant' : 'smooth'
        element.scrollBy({ top: by * clientHeight, behavior })
      } else if (!isHeld) {
        goTo(at + Math.sign(by), by < 0)
      }
    },
    [at, goTo]
  )
  return { scroller, move }
}
