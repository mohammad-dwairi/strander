import { useEffect, useRef, useState } from 'react'

import { drawImage } from './draw-image'

/** Draws an image on a canvas once its bytes are there, and says how far that is. */
export const useDrawing = (bytes?: Uint8Array<ArrayBuffer>) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState<{ readonly of: Uint8Array; readonly is: 'drawn' | 'failed' }>()
  useEffect(() => {
    if (!bytes) {
      return
    }
    let isGone = false
    const end = (is: 'drawn' | 'failed') => () => !isGone && setDone({ of: bytes, is })
    drawImage(bytes, () => (isGone ? null : canvas.current)).then(end('drawn'), end('failed'))
    return () => {
      isGone = true
    }
  }, [bytes])
  return { canvas, is: bytes && done?.of === bytes ? done.is : 'waiting' }
}
