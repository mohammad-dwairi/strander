import { useLayoutEffect, useRef } from 'react'

import { EASE, isStill } from './still'

/** How long a panel takes, in milliseconds. */
const TIME = 160

/**
 * From behind its own edge, where the element around it cuts it off. It moves by its transform alone: WebKit runs that apart
 * from the page, and what else moved with it, such as a clip path, would be drawn out of step.
 */
const START = {
  left: 'translateX(-100%)',
  right: 'translateX(100%)',
  bottom: 'translateY(100%)'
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
      find()?.animate?.([{ transform: START[side] }, { transform: 'none' }], { duration: TIME, easing: EASE })
    }
    last.current = { isThere, beside }
  })
}
