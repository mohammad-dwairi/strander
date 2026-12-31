import { keepPreviousData, useQueries } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CodeFolder } from '@ipc/types/code-folder'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { AGAIN, MOST } from '@records/codebase'
import { entryAt, treePathOf } from '../places'

/**
 * What is in the linked folders of a project, and in those of their folders that are open, as one tree: the linked folders
 * stand at its top, and the id of one begins the way of whatever is in it.
 */
export const useLinkedEntries = (
  { workspaceId, projectId }: LinkedFoldersOfProject,
  linked: readonly LinkedFolder[],
  open: ReadonlySet<string>
) => {
  const opened = [...open].map(entryAt)
  const results = useQueries({
    queries: linked.map(({ id }) => {
      const folders = opened
        .filter(({ folderId }) => folderId === id)
        .map(({ path }) => path)
        .slice(0, MOST)
      return {
        // One that is closed is looked at too, so that it is known when its folder is gone.
        queryKey: ['code-folders', id, folders],
        queryFn: () => call('list_code_folders', { codebase: { workspaceId, projectId, id }, folders }),
        refetchInterval: AGAIN,
        // While a folder opens, the others stay.
        placeholderData: keepPreviousData<CodeFolder[]>,
        gcTime: 0
      }
    })
  })
  const top: CodeFolder = {
    path: '',
    entries: linked.map(({ id }) => ({ name: id, isFolder: true, isPackage: false })),
    isCut: false
  }
  const within = results.flatMap(({ data = [], error }, at) =>
    // What was read before is not there any more.
    error ? [] : data.map((folder) => ({ ...folder, path: treePathOf({ folderId: linked[at].id, path: folder.path }) }))
  )
  return {
    folders: [top, ...within],
    /** The linked folders that could not be read, and why. */
    failed: results.flatMap(({ error }, at) => (error ? [{ folder: linked[at], error }] : [])),
    readAgain: () => results.forEach(({ refetch }) => void refetch())
  }
}
