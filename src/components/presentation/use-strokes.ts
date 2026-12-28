import { useCallback, useEffect, useState } from 'react'

import type { Stroke } from './ink'

const nothingDrawn: readonly Stroke[] = []

/** What is drawn over the screen that is shown. */
export const useStrokes = () => {
  const [strokes, setStrokes] = useState(nothingDrawn)
  const clear = useCallback(() => setStrokes(nothingDrawn), [])
  const undo = useCallback(() => setStrokes((strokes) => strokes.slice(0, -1)), [])
  useEffect(() => {
    // The lines would lie beside the words that they were drawn on.
    window.addEventListener('resize', clear)
    return () => window.removeEventListener('resize', clear)
  }, [clear])
  return { strokes, setStrokes, clear, undo }
}
