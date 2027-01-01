import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { keyOf } from './cache'

/** The questions of a project, open and decided. Nothing is read without one. */
export const useQuestions = (workspaceId: string, projectId?: string) =>
  useQuery({
    queryKey: keyOf({ workspaceId, projectId: projectId ?? '' }),
    queryFn: projectId ? () => call('list_questions', { workspaceId, projectId }) : skipToken
  })
