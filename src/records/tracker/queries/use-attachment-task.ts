import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { type AttachmentTask, readAll, write } from './cache'

export const useAttachmentTask = (tracker: TrackerAt, ticketId: string) => {
  const cache = useQueryClient()
  return useMutation<void, CommandError, AttachmentTask>({
    mutationFn: async ({ do: what, id }) => {
      const args = { tracker, ticketId, id }
      if (what === 'open') {
        await call('open_attachment', args)
      } else if (what === 'save') {
        await call('save_attachment', args)
      } else {
        await write(cache, tracker, await call('delete_attachment', args))
      }
    },
    onError: () => readAll(cache, tracker)
  })
}
