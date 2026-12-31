import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN } from '@records/codebase'
import { worktreeKey } from './cache'
import { restAfter, timed } from './resting'

/** How often a worktree is read that is in the list alone, in milliseconds. */
const SELDOM = 10_000

/** What was changed in a worktree since its last commit. Nothing is read without an id. */
export const useWorktree = (codebase: CodebaseOfProject, worktree?: string, isChosen = false) => {
  const key = `${codebase.id} ${worktree}`
  return useQuery({
    queryKey: [...worktreeKey(codebase.id), 'state', worktree],
    queryFn: worktree ? () => timed(key, () => call('read_worktree', { codebase, worktree })) : skipToken,
    refetchInterval: () => restAfter(key, isChosen ? AGAIN : SELDOM)
  })
}
