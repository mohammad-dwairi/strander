import { useEffect } from 'react'

import { enterFullScreen, isFullScreen, leaveFullScreen } from '@ipc/commands'

/** Fills the screen as long as it is there. A window that filled it before goes on to. */
export const useWholeScreen = (isWanted: boolean) => {
  useEffect(() => {
    if (!isWanted) {
      return
    }
    let isOver = false
    const entering = isFullScreen().then((wasFull) => {
      if (wasFull || isOver) {
        return false
      }
      enterFullScreen()
      return true
    })
    return () => {
      isOver = true
      void entering.then((hasEntered) => hasEntered && leaveFullScreen())
    }
  }, [isWanted])
}
