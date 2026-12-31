import { type QueryClient, useQueryClient } from '@tanstack/react-query'

import { call, noteOtherWindows } from '@ipc/commands'
import type { Shown } from '@ipc/types/shown'
import type { WindowNews } from '@ipc/types/window-news'
import { readRecordsAgain } from '@records/activity'
import { notificationsKey } from '@records/notification'
import { useWatch } from '@records/watch'

/** Reads again what another window can have changed. */
const readAgain = (cache: QueryClient) =>
  Promise.all([
    readRecordsAgain(cache),
    cache.invalidateQueries({ queryKey: ['workspaces'] }),
    cache.invalidateQueries({ queryKey: ['codebases'] }),
    cache.invalidateQueries({ queryKey: ['linked-folders'] }),
    cache.invalidateQueries({ queryKey: notificationsKey })
  ])

/**
 * Follows the other windows for as long as this one is open: what they change is read again here. `onClose` is called when
 * the person closes this one while there are others, and `onShow` when they pressed a notification that leads here.
 */
export const useWatchWindow = (onClose: () => void, onShow: (shown: Shown) => void) => {
  const cache = useQueryClient()
  useWatch<WindowNews>(
    (version) => call('watch_window', { version }),
    (news, last) => {
      noteOtherWindows(!news.isAlone)
      // What was changed before the first answer can be newer than what is read here.
      if (news.changes !== (last?.changes ?? 0)) {
        void readAgain(cache)
      }
      if (last && news.closings !== last.closings) {
        onClose()
      }
      if (news.shows) {
        onShow(news.shows)
      }
    }
  )
}
