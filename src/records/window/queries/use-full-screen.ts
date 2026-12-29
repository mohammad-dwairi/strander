import { useEffect, useState } from 'react'

import { isFullScreen } from '@ipc/commands'

/** Longer than the Mac takes to leave full screen, which it says only after the window has its last size. */
const SETTLED = 1000

/** Whether the window fills the screen. The window has another size each time that this changes. */
export const useFullScreen = () => {
  const [isFull, setFull] = useState(false)
  useEffect(() => {
    let isGone = false
    let timer: ReturnType<typeof setTimeout>
    const ask = async () => {
      const isFull = await isFullScreen()
      if (!isGone) {
        setFull(isFull)
      }
    }
    const onResize = () => {
      void ask()
      clearTimeout(timer)
      timer = setTimeout(() => void ask(), SETTLED)
    }
    void ask()
    window.addEventListener('resize', onResize)
    return () => {
      isGone = true
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [])
  return isFull
}
