import { queryOptions, useQueries } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { OnePlace } from '@ipc/types/one-place'
import { projectsOf } from '@records/project'
import { useWorkspaces } from '@records/workspace'
import { listKey, type WorkspaceToMoveTo } from './cache'

const foldersOf = (place: OnePlace) =>
  queryOptions({
    queryKey: listKey(place),
    queryFn: () => call('list_folders', { ...place })
  })

/** Every place there is, in all workspaces, as far as each is read. */
export const useWorkspacesToMoveTo = (): {
  readonly places: readonly WorkspaceToMoveTo[]
  readonly isReading: boolean
  readonly error: CommandError | null
} => {
  const workspaces = useWorkspaces()
  const all = workspaces.data ?? []
  const projects = useQueries({ queries: all.map(({ id }) => projectsOf(id)) })
  const places = all.flatMap(({ id: workspaceId }, at) => [
    { workspaceId, projectId: null },
    ...(projects[at].data ?? []).map(({ id }) => ({
      workspaceId,
      projectId: id
    }))
  ])
  const folders = useQueries({ queries: places.map(foldersOf) })
  /** The folders of each project, and of each workspace itself, by its id. */
  const foldersIn = new Map(
    places.map(({ workspaceId, projectId }, at) => [projectId ?? workspaceId, folders[at].data ?? []])
  )
  const reads = [workspaces, ...projects, ...folders]
  return {
    places: all.map((workspace, at) => ({
      workspace,
      folders: foldersIn.get(workspace.id)!,
      projects: (projects[at].data ?? []).map((project) => ({
        project,
        folders: foldersIn.get(project.id)!
      }))
    })),
    isReading: reads.some(({ isPending }) => isPending),
    error: reads.find(({ error }) => error)?.error ?? null
  }
}
