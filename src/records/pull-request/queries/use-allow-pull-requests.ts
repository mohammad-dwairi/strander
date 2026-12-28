import { useMutation, useQueryClient } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { noteCodebase } from '@records/codebase'
import { noteSaved } from '@records/saving'
import { ofCodebase } from './cache'

/** Lets Strander read the pull requests of a repository for a codebase, or of none any more. */
export const useAllowPullRequests = (codebase: CodebaseOfProject) => {
  const cache = useQueryClient()
  const { workspaceId, id } = codebase
  return useMutation({
    mutationFn: (repository: string | null) => call('allow_pull_requests', { codebase, repository }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId)
      noteCodebase(cache, codebase, changed)
      // What was read before is gone too.
      cache.removeQueries({ queryKey: ofCodebase(id) })
    }
  })
}
