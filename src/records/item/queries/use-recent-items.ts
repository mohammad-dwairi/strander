import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import { recentKey } from '@records/saving'

/** More than any view shows, because each leaves some of them out, such as the scratches. */
const MOST = 100

/** The items that were changed last, the last one first: those of a project, or without one those of all of the workspace. */
export const useRecentItems = (workspaceId: string, projectId: string | null = null) =>
  useQuery({
    queryKey: [...recentKey(workspaceId), 'items', projectId],
    queryFn: () => call('list_recent_items', { workspaceId, projectId, most: MOST })
  })
