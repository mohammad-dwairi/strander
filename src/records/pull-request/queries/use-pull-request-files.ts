import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import { ofCodebase } from './cache'

/**
 * The files that a pull request changes, as it was read. They stay on screen while those of a new commit are read. Nothing is
 * read without both.
 */
export const usePullRequestFiles = (
  codebase: CodebaseOfProject | undefined,
  pull: Pick<PullRequestRead, 'number' | 'base' | 'head'> | undefined
) => {
  const { number, base, head } = pull ?? {}
  return useQuery({
    queryKey: [...ofCodebase(codebase?.id ?? ''), 'files', number, base, head],
    queryFn:
      codebase && pull
        ? () => call('list_pull_request_files', { codebase, number: pull.number, base: pull.base, head: pull.head })
        : skipToken,
    // Two commits never change.
    staleTime: Infinity,
    placeholderData: keepPreviousData
  })
}
