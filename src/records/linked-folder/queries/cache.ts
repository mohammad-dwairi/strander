import type { QueryClient } from '@tanstack/react-query'

import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import { noteSaved } from '@records/saving'

export const linkedFoldersKey = (workspaceId: string, projectId: string) => ['linked-folders', workspaceId, projectId]

/** Takes over that a folder is linked, or with nothing that it is not any more. */
export const noteLinked = (
  cache: QueryClient,
  { workspaceId, projectId, id }: LinkedFolderOfProject,
  linked?: LinkedFolder
) => {
  noteSaved(cache, workspaceId)
  cache.setQueryData<LinkedFolder[]>(linkedFoldersKey(workspaceId, projectId), (all = []) => [
    ...all.filter((one) => one.id !== id),
    ...(linked ? [linked] : [])
  ])
}
