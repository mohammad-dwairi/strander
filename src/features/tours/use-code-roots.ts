import { useMemo } from 'react'

import type { OneProject } from '@ipc/types/one-project'
import { type FileRoot, useCodebases } from '@records/codebase'

/** The codebases of a project, as the places where the files of a tour are found. */
export const useCodeRoots = (project?: OneProject) => {
  const { data } = useCodebases(project?.workspaceId ?? '', project?.projectId)
  return useMemo(() => (data ?? []).map(({ id, folder }): FileRoot => ({ id, folder, isCodebase: true })), [data])
}
