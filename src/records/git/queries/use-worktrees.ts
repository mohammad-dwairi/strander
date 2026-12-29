import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN } from '@records/codebase'

const worktreesKey = (codebaseId: string) => ['git-worktrees', codebaseId]

/** The worktrees of the repository, the main one first. An agent makes one at any time. */
export const useWorktrees = (codebase: CodebaseOfProject, isShown = true) =>
  useQuery({
    queryKey: worktreesKey(codebase.id),
    queryFn: isShown ? () => call('list_worktrees', codebase) : skipToken,
    refetchInterval: AGAIN
  })
