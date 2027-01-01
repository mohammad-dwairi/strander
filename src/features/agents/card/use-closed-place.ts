import type { WorkPlace } from '@ipc/types/work-place'
import { isOpenToAi, useAiAccess } from '@records/ai-access'
import { useProjectsOfAll } from '@records/project'
import { useWorkspaces } from '@records/workspace'

const NONE: readonly never[] = []

/** The name of the project that an app worked in last, or of the workspace, when the person has closed that to AI since. */
export const useClosedPlace = (about: WorkPlace | null) => {
  const { data: access } = useAiAccess()
  const { data: workspaces = NONE } = useWorkspaces()
  const projects = useProjectsOfAll(workspaces)
  if (!about || !access || isOpenToAi(access, about.workspaceId, about.projectId)) {
    return undefined
  }
  const at = workspaces.findIndex(({ id }) => id === about.workspaceId)
  return about.projectId === null
    ? workspaces[at]?.name
    : projects[at]?.find(({ id }) => id === about.projectId)?.details.name
}
