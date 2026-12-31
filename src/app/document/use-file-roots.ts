import { useMemo } from 'react'

import type { OnePlace } from '@ipc/types/one-place'
import { type FileRoot, useCodebases } from '@records/codebase'
import { useLinkedFolders } from '@records/linked-folder'

const rootsOf = (all: readonly Omit<FileRoot, 'isCodebase'>[] = [], isCodebase: boolean) =>
  all.map(({ id, folder }): FileRoot => ({ id, folder, isCodebase }))

/** The folders of the Mac that the texts of a project can lead into, as far as they are known, and whether these are all. */
export const useFileRoots = ({ workspaceId, projectId }: OnePlace) => {
  const { data: codebases } = useCodebases(workspaceId, projectId ?? undefined)
  const { data: folders } = useLinkedFolders(workspaceId, projectId ?? undefined)
  return useMemo(
    () => ({
      roots: [...rootsOf(codebases, true), ...rootsOf(folders, false)],
      // Outside a project no folder is linked.
      areAll: projectId === null || (codebases !== undefined && folders !== undefined)
    }),
    [codebases, folders, projectId]
  )
}
