import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NewItem } from '@ipc/types/new-item'
import { noteSaved } from '@records/saving'
import { writeItem } from './cache'

/** Creates an item. The caller makes the id once and keeps it for another try, so that one intent makes one item. */
export const useCreateItem = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (item: NewItem) => call('create_item', item),
    onSuccess: (created, { workspaceId }) => {
      noteSaved(cache, workspaceId)
      return writeItem(cache, workspaceId, created)
    }
  })
}
