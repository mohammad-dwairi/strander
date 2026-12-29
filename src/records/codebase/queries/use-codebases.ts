import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { codebasesKey } from './cache'

/** Every codebase of a project, the one that was linked first at the start. Nothing is read without a project. */
export const useCodebases = (workspaceId: string, projectId?: string) =>
  useQuery({
    queryKey: codebasesKey(workspaceId, projectId ?? ''),
    queryFn: projectId ? () => call('list_codebases', { workspaceId, projectId }) : skipToken
  })
