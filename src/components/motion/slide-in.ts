import { useLayoutEffect, useRef } from 'react'

import { EASE, isStill } from './still'

/** How long a panel takes, in milliseconds. */
const TIME = 160

/** From behind its own edge, and cut off there, so that it is never over the strip or the page beside it. */
const START = {
  left: { transform: 'translateX(-100%)', clipPath: 'inset(0 0 0 100%)' },
  right: { transform: 'translateX(100%)', clipPath: 'inset(0 100% 0 0)' },
  bottom: { transform: 'translateY(100%)', clipPath: 'inset(0 0 100% 0)' }
}

interface SlideIn {
  readonly side: keyof typeof START
  readonly find: () => Element | null | undefined
  readonly isThere: boolean
  /** What is on the page. Another tab is there at once, with the panels that belong to it. */
  readonly beside?: string
}

/**
 * Lets a panel slide in from its side when there was none a moment ago. One that takes the place of another is there at once,
 * and so are the ones that a window starts with.
 */
export const useSlideIn = ({ side, find, isThere, beside }: SlideIn) => {
  const last = useRef({ isThere, beside })
  useLayoutEffect(() => {
    const { isThere: wasThere, beside: before } = last.current
    if (isThere && !wasThere && before === beside && !isStill()) {
      find()?.animate?.([START[side], { transform: 'none', clipPath: 'inset(0)' }], { duration: TIME, easing: EASE })
    }
    last.current = { isThere, beside }
  })
}
