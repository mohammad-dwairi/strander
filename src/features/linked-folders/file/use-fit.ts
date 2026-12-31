import { type RefObject, useLayoutEffect, useState } from 'react'

import type { MadeSize } from '@records/linked-folder'

/** What stays free around an image, on both sides together, and below it for the bar, in pixels. */
const AROUND = 48

const BAR = 48

/** How large an image is drawn so that all of it is in sight, and never larger than it was made. */
export const useFit = (room: RefObject<HTMLElement | null>, size?: MadeSize) => {
  const [free, setFree] = useState<MadeSize>()
  useLayoutEffect(() => {
    const element = room.current
    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(() =>
      // With the bars that scroll, which come and go with the image itself.
      setFree({ width: element.offsetWidth - AROUND, height: element.offsetHeight - AROUND - BAR })
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [room])
  if (!free || !size) {
    return 1
  }
  return Math.max(0.01, Math.min(1, free.width / size.width, free.height / size.height))
}
