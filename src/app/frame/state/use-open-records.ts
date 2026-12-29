import { useState } from 'react'

import { keepRecentProject, type Places, recentFirst, recentProjects } from '@app/places'
import type { Workspace } from '@ipc/types/workspace'
import { useFolders } from '@records/folder'
import { useItems } from '@records/item'
import { useProjects } from '@records/project'

export type OpenRecords = ReturnType<typeof useOpenRecords>

/** The records of the workspace that the window is in, and those of the project on screen. */
export const useOpenRecords = (workspace: Workspace, workspaces: readonly Workspace[], places: Places) => {
  const projects = useProjects(workspace.id)
  const [recent, setRecent] = useState(() => recentProjects(workspace.id))
  const list = projects.data ?? []
  const project = list.find(({ id }) => id === places.projectId)
  const ofProject = useItems(workspace.id, project?.id)
  const own = useItems(workspace.id, null)
  /** Where scratches and reminders are, whatever is open. */
  const personalId = workspaces.find(({ isPersonal }) => isPersonal)?.id
  const ofPersonal = useItems(personalId ?? '', personalId ? null : undefined)
  const items = project ? ofProject : own
  const folders = useFolders(workspace.id, places.projectId ? project?.id : null)
  return {
    projects,
    list,
    byRecent: recentFirst(list, recent),
    // A tab whose project is gone, or not read yet, is not drawn.
    openProjects: places.projectIds.flatMap((id) => list.find((other) => other.id === id) ?? []),
    project,
    here: { workspaceId: workspace.id, projectId: places.projectId ?? null },
    personalId,
    /** The items of the project on screen, of the workspace itself and of Personal. */
    ofProject,
    own,
    ofPersonal,
    /** Those of what is on screen. */
    items,
    itemList: items.data ?? [],
    folders,
    folderList: folders.data ?? [],

    /** Keeps that the person was in a project last. */
    visit: (id: string) => setRecent(keepRecentProject(workspace.id, recent, id))
  }
}
