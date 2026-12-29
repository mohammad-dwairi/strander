import { useEffect } from 'react'

import { call, logError } from '@ipc/commands'

/** Tells the core which workspace this window is for alone, or null when it leads to Home, so that others can lead to it. */
export const useNoteWindow = (workspaceId?: string | null) => {
  useEffect(() => {
    if (workspaceId !== undefined) {
      call('note_window', { workspaceId }).catch(() => logError('It could not be kept whom the window is for'))
    }
  }, [workspaceId])
}
