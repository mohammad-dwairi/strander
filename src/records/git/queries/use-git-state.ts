import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN } from '@records/codebase'
import { stateKey } from './cache'
import { restAfter, timed } from './resting'

/**
 * What was changed in a codebase since its last commit, or null when it has no Git. While it is watched it is read again and
 * again, because other programs change it too.
 */
export const useGitState = (codebase?: CodebaseOfProject, isWatched = true) =>
  useQuery({
    queryKey: stateKey(codebase?.id),
    queryFn: codebase ? () => timed(codebase.id, () => call('read_git_state', codebase)) : skipToken,
    refetchInterval: isWatched && (() => restAfter(codebase?.id ?? '', AGAIN))
  })
