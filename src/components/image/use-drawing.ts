import { useEffect, useState } from 'react'

import { drawImage, type ImageSize } from './draw-image'

/** The longest side that is drawn, in pixels: a text is never as wide, also on a sharp screen. */
const LONGEST_SIDE = 2_048

/**
 * Draws an image on a canvas once its bytes are there, and says how far that is. The window loads no image from anywhere,
 * so its content policy allows none.
 */
export const useDrawing = (bytes?: Uint8Array<ArrayBuffer>, longest = LONGEST_SIDE) => {
  /** Another one after a problem stood in its place, on which the image is drawn again. */
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [done, setDone] = useState<{ readonly of: Uint8Array; readonly size?: ImageSize }>()
  useEffect(() => {
    if (!bytes || !canvas) {
      return
    }
    let isGone = false
    const end = (size?: ImageSize) => {
      if (!isGone) {
        setDone({ of: bytes, size })
      }
    }
    drawImage(bytes, longest, () => (isGone ? null : canvas)).then(end, () => end())
    return () => {
      isGone = true
    }
  }, [bytes, canvas, longest])
  const isDone = bytes !== undefined && done?.of === bytes
  return {
    canvas: setCanvas,
    is: !isDone ? 'waiting' : done.size ? 'drawn' : 'failed',
    /** How large the one was made that is on the canvas now, also while the next one is read. */
    size: done?.size
  } as const
}
