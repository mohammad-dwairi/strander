import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

/** What a person does that says where they want to be. */
const ACTS = ['pointerdown', 'contextmenu', 'keydown'] as const

/** Moves the focus to a side of the page. */
export const useFocusSide = (sides: readonly RefObject<HTMLElement | null>[], at: 0 | 1) => {
  const used = useRef(at)
  const waiting = useRef<AbortController>(undefined)
  /** A tour has keys of its own, which it hears in its text. */
  const focusUsed = () => {
    const side = sides[used.current].current
    const reading = side?.querySelector<HTMLElement>('[data-keys=tour] [data-column]')
    ;(reading ?? side)?.focus({ preventScroll: true })
  }
  useLayoutEffect(() => {
    used.current = at
    if (!waiting.current || waiting.current.signal.aborted) {
      return
    }
    focusUsed()
    // A menu that is gone gives the focus back only when nothing has it. So all is done, unless one is still there, or what
    // covered the page still kept the focus from it.
    const isThere = sides[at].current?.contains(document.activeElement)
    if (isThere && !document.querySelector('[role=menu]')) {
      waiting.current.abort()
    }
  })
  useEffect(() => () => waiting.current?.abort(), [])

  return {
    /**
     * Goes to the side in use, together with a change of it. A menu that takes longer to close brings the focus back to
     * what opened it, so it goes there once more after that. What the person does meanwhile goes before: they can be in a
     * text or in another menu by then, which would lose it.
     */
    focusSide: () => {
      waiting.current?.abort()
      const wait = new AbortController()
      const { signal } = wait
      waiting.current = wait
      for (const act of ACTS) {
        window.addEventListener(act, () => wait.abort(), {
          capture: true,
          signal
        })
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (signal.aborted) {
            return
          }
          wait.abort()
          focusUsed()
        })
      )
    },

    /** Goes on in the text of a side that is on screen, at once, so that the next key is typed there. */
    writeIn: (side: 0 | 1) => {
      waiting.current?.abort()
      const element = sides[side].current
      const text = element?.querySelector<HTMLElement>('[contenteditable=true]')
      ;(text ?? element)?.focus({ preventScroll: true })
    }
  }
}
