import { skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { linkedFoldersKey } from './cache'

/** Every linked folder of a project, the one that was linked first at the start. Nothing is read without a project. */
export const useLinkedFolders = (workspaceId: string, projectId?: string) =>
  useQuery({
    queryKey: linkedFoldersKey(workspaceId, projectId ?? ''),
    queryFn: projectId ? () => call('list_linked_folders', { workspaceId, projectId }) : skipToken
  })
