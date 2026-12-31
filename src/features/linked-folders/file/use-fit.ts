import { useCallback, useState } from 'react'

import type { MadeSize } from '@records/linked-folder'

/** What stays free around an image, on both sides together, and below it for the bar, in pixels. */
const AROUND = 48

const BAR = 48

/** How large an image is drawn so that all of it is in sight, and never larger than it was made. */
export const useFit = (size?: MadeSize) => {
  const [free, setFree] = useState<MadeSize>()
  /** For the element that the image stands in, which is another one after an image that could not be shown. */
  const room = useCallback((element: HTMLElement | null) => {
    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(() =>
      // With the bars that scroll, which come and go with the image itself.
      setFree({ width: element.offsetWidth - AROUND, height: element.offsetHeight - AROUND - BAR })
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const fit = free && size ? Math.max(0.01, Math.min(1, free.width / size.width, free.height / size.height)) : 1
  return { room, fit }
}
