import { type QueryClient, queryOptions } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { Project } from '@ipc/types/project'
import { changeRead } from '@records/saving'

export const keyOf = (workspaceId: string) => ['projects', workspaceId]

/** How the projects of a workspace are read. */
export const projectsOf = (workspaceId: string) =>
  queryOptions({
    queryKey: keyOf(workspaceId),
    queryFn: () => call('list_projects', { workspaceId })
  })

/** Writes what a command answered into the list. */
export const write = (cache: QueryClient, workspaceId: string, change: (projects: Project[]) => Project[]) =>
  changeRead<Project[]>(cache, keyOf(workspaceId), (projects) => projects && change(projects))
