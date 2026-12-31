import { queryOptions } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { FileStatesOfPullRequest } from '@ipc/types/file-states-of-pull-request'
import { ofCodebase } from './cache'

/** Reads the text of a file at two commits, where it can have two names. */
export const fileStates = (asked: FileStatesOfPullRequest) => {
  const { codebase, base, head, path, pathBefore } = asked
  return queryOptions({
    queryKey: [...ofCodebase(codebase.id), 'file', base, head, path, pathBefore],
    queryFn: () => call('read_pull_request_file', asked),
    // Two commits never change.
    staleTime: Infinity
  })
}
