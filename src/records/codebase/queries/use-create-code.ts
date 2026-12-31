import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NewCodeEntry } from '@ipc/types/new-code-entry'
import { foldersKey } from './cache'

/** Creates an empty file or a folder, where nothing of that name is. */
export const useCreateCode = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (entry: NewCodeEntry) => call('create_code_entry', entry),
    onSuccess: (_, { codebase }) => void cache.invalidateQueries({ queryKey: foldersKey(codebase.id) })
  })
}
