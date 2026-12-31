import { useCallback, useState } from 'react'

/** Which screen is shown, out of so many, and whether the person came back to it from the one after it. */
export const usePlace = (count: number, onLeave: () => void) => {
  const [{ at, isFromAfter }, setPlace] = useState({ at: 0, isFromAfter: false })
  // The text can get shorter while it is presented.
  if (at >= count) {
    setPlace({ at: count - 1, isFromAfter: false })
    onLeave()
  }
  const goTo = useCallback(
    (to: number, isFromAfter = false) => {
      if (to < 0 || to >= count || to === at) {
        return
      }
      setPlace({ at: to, isFromAfter })
      onLeave()
    },
    [at, count, onLeave]
  )
  return { at, isFromAfter, goTo }
}
