import { type UseQueryResult } from '@tanstack/react-query'

import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { useEachRead } from '@records/reading'
import { projectsOf } from './cache'

const queryOf = ({ id }: Workspace) => projectsOf(id)

const knownOf = ({ data }: UseQueryResult<Project[]>) => data

/** The projects of each of these workspaces, in their order, and nothing for one whose projects are not read yet. */
export const useProjectsOfAll = (workspaces: readonly Workspace[]) => useEachRead(workspaces, queryOf, knownOf)
