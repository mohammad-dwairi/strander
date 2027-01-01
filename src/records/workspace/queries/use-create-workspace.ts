import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { NewWorkspace } from '@ipc/types/new-workspace'
import { aiAccessKey } from '@records/ai-access'
import { write } from './cache'

/** Creates a workspace. The caller keeps the id for another try, so that one intent makes one workspace. */
export const useCreateWorkspace = () => {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (workspace: NewWorkspace) => call('create_workspace', workspace),
    onSuccess: (created) => {
      void cache.invalidateQueries({ queryKey: aiAccessKey })
      return write(cache, (workspaces) => [...workspaces.filter(({ id }) => id !== created.id), created])
    }
  })
}
