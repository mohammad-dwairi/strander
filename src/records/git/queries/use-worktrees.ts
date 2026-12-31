import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN } from '@records/codebase'

/** The worktrees of the repository, the main one first. An agent makes one at any time. */
export const useWorktrees = (codebase: CodebaseOfProject) =>
  useQuery({
    queryKey: ['git-worktrees', codebase.id],
    queryFn: () => call('list_worktrees', codebase),
    refetchInterval: AGAIN
  })
