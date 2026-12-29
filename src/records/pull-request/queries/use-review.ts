import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { reviewKey } from './cache'

/** What the person wants to say of a pull request and did not send yet. It is on this Mac. */
export const useReview = (codebase: CodebaseOfProject, number: number) =>
  useQuery({
    queryKey: reviewKey(codebase, number),
    queryFn: () => call('read_review', { codebase, number }),
    staleTime: Infinity
  })
