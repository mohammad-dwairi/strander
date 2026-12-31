import { useMemo } from 'react'

import type { OnePlace } from '@ipc/types/one-place'
import { type FileRoot, useCodebases } from '@records/codebase'
import { useLinkedFolders } from '@records/linked-folder'

/** The folders of the Mac that the texts of a project can lead into, or nothing until all of them are known. */
export const useFileRoots = ({ workspaceId, projectId }: OnePlace) => {
  const { data: codebases } = useCodebases(workspaceId, projectId ?? undefined)
  const { data: folders } = useLinkedFolders(workspaceId, projectId ?? undefined)
  return useMemo(() => {
    const rootsOf = (all: readonly Omit<FileRoot, 'isCodebase'>[], isCodebase: boolean) =>
      all.map(({ id, folder }): FileRoot => ({ id, folder, isCodebase }))
    return codebases && folders && [...rootsOf(codebases, true), ...rootsOf(folders, false)]
  }, [codebases, folders])
}
