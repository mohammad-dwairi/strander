import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { noteCodebase } from '@records/codebase'
import { noteSaved } from '@records/saving'
import { worktreeKey } from './cache'

/** Lets Strander read the worktrees of a codebase, or not any more. */
export const useAllowWorktrees = (codebase: CodebaseOfProject) => {
  const cache = useQueryClient()
  const { workspaceId, id } = codebase
  return useMutation({
    mutationFn: (isAllowed: boolean) => call('allow_worktrees', { codebase, isAllowed }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId)
      noteCodebase(cache, codebase, changed)
      // What was read before is gone too, also from a tab.
      void cache.resetQueries({ queryKey: worktreeKey(id) })
    }
  })
}
