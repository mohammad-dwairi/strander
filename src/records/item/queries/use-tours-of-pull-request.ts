import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { itemsKey } from './cache'

/** The tours that lead through a pull request, the one that was changed last first. They are read again with the items. */
export const useToursOfPullRequest = (codebase: CodebaseOfProject, number: number) =>
  useQuery({
    queryKey: [...itemsKey(codebase), 'tours-of', codebase.id, number],
    queryFn: () => call('list_tours_of_pull_request', { codebase, number })
  })
