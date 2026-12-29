import { useMutation } from '@tanstack/react-query'

import { call, noteOtherWindows } from '@ipc/commands'
import type { WindowSought } from '@ipc/types/window-sought'
import type { WindowStart } from '@ipc/types/window-start'

export interface OpenedWindow {
  /** The window to go to in its place, when there is one already. */
  readonly sought?: WindowSought
  /** Where a new one begins. Without it, none is opened. */
  readonly start?: WindowStart
}

/** Leads to another window, or opens one, which begins at a place. Tells whether the person is in another one then. */
export const useOpenWindow = () =>
  useMutation({
    mutationFn: async ({ sought, start }: OpenedWindow) => {
      if (sought && (await call('find_window', sought))) {
        return true
      }
      if (start) {
        // It is told of what is still being saved here.
        noteOtherWindows(true)
        await call('open_window', start)
      }
      return start !== undefined
    }
  })
