import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import { AGAIN, startKey } from './cache'

/** What the checked-out branch can do by now. It is asked again once a commit was made or pushed. */
export const useBranchNow = (codebase: CodebaseOfProject, { branch, head, upstream, ahead }: GitState) =>
  useQuery({
    queryKey: [...startKey(codebase.id), branch, 'now', head, upstream, ahead],
    queryFn: () => call('start_pull_request', { codebase, into: null }),
    refetchInterval: AGAIN
  })
