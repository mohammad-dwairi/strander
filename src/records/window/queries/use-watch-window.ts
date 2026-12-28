import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'

import { call, noteOtherWindows } from '@ipc/commands'
import type { Shown } from '@ipc/types/shown'
import type { WindowNews } from '@ipc/types/window-news'
import { readRecordsAgain } from '@records/activity'
import { notificationsKey } from '@records/notification'

/** How long it takes until the core is asked again, in milliseconds. */
const PAUSE = 50

/** The same after a failure. */
const LONG_PAUSE = 5000

const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

/** Reads again what another window can have changed. */
const readAgain = (cache: QueryClient) =>
  Promise.all([
    readRecordsAgain(cache),
    cache.invalidateQueries({ queryKey: ['workspaces'] }),
    cache.invalidateQueries({ queryKey: ['codebases'] }),
    cache.invalidateQueries({ queryKey: notificationsKey })
  ])

/**
 * Follows the other windows for as long as this one is open: what they change is read again here. `onClose` is called when
 * the person closes this one while there are others, and `onShow` when they pressed a notification that leads here. The core answers once there is something new.
 */
export const useWatchWindow = (onClose: () => void, onShow: (shown: Shown) => void) => {
  const cache = useQueryClient()
  const close = useEffectEvent(onClose)
  const show = useEffectEvent(onShow)
  useEffect(() => {
    let isOver = false
    const watch = async () => {
      let last: WindowNews | undefined
      while (!isOver) {
        try {
          const version = last?.version ?? 0
          const news = await call('watch_window', { version })
          if (isOver) {
            return
          }
          noteOtherWindows(!news.isAlone)
          // What was changed before the first answer can be newer than what is read here.
          if (news.changes !== (last?.changes ?? 0)) {
            void readAgain(cache)
          }
          if (last && news.closings !== last.closings) {
            close()
          }
          if (news.shows) {
            show(news.shows)
          }
          last = news
          await pause(PAUSE)
        } catch {
          await pause(LONG_PAUSE)
        }
      }
    }
    void watch()
    return () => {
      isOver = true
    }
  }, [cache])
}
