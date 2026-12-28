import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN } from '@records/codebase'
import { worktreeKey } from './cache'

/** The text of a file of a worktree in the last commit there, and as it is on the disk by now. */
export const useWorktreeFile = (codebase: CodebaseOfProject, worktree: string, path: string) =>
  useQuery({
    queryKey: [...worktreeKey(codebase.id), 'file', worktree, path],
    queryFn: () => call('read_worktree_file', { worktree: { codebase, worktree }, path }),
    refetchInterval: AGAIN,
    gcTime: 0
  })
