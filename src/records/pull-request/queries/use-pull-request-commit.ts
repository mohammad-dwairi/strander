import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { ofCodebase } from './cache'

/** What a commit of a pull request says, and the files that it changes. */
export const usePullRequestCommit = (codebase: CodebaseOfProject, commit: string) =>
  useQuery({
    queryKey: [...ofCodebase(codebase.id), 'commit', commit],
    queryFn: () => call('read_pull_request_commit', { codebase, commit }),
    // A commit never changes.
    staleTime: Infinity
  })
