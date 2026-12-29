import { type FC, useEffect, useRef, useState } from 'react'

import styles from '../live.module.css'

/** The widest that a picture is drawn, in pixels, which is enough where a document is presented too. */
const WIDEST = 1000

interface PictureProps {
  /** The bytes of a picture, in Base64. */
  readonly bytes: string
}

/**
 * The picture of a page. The window loads no picture, wherever it is from, so this one is drawn from its bytes. One that cannot
 * be read is left out.
 */
export const Picture: FC<PictureProps> = ({ bytes }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [isDrawn, setIsDrawn] = useState(false)
  useEffect(() => {
    let isGone = false
    const draw = async () => {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), (sign) => sign.charCodeAt(0))]))
      const place = canvas.current
      if (place && !isGone) {
        const scale = Math.min(1, WIDEST / picture.width)
        place.width = Math.round(picture.width * scale)
        place.height = Math.round(picture.height * scale)
        place.getContext('2d')?.drawImage(picture, 0, 0, place.width, place.height)
        setIsDrawn(true)
      }
      picture.close()
    }
    draw().catch(() => setIsDrawn(false))
    return () => {
      isGone = true
    }
  }, [bytes])
  // It says nothing that the title beside it does not.
  return <canvas ref={canvas} aria-hidden hidden={!isDrawn} className={styles.picture} />
}
