import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { AGAIN, ofCodebase } from './cache'

/** A pull request with its checks, its commits and what was said about it. Nothing is read without a codebase. */
export const usePullRequest = (codebase: CodebaseOfProject | undefined, number: number) =>
  useQuery({
    queryKey: [...ofCodebase(codebase?.id ?? ''), 'one', number],
    queryFn: codebase ? () => call('read_pull_request', { codebase, number }) : skipToken,
    refetchInterval: AGAIN
  })
