import type { QueryClient } from '@tanstack/react-query'

import type { Workspace } from '@ipc/types/workspace'
import { changeRead } from '@records/saving'

export const queryKey = ['workspaces']

/** Writes what a command answered into the list. */
export const write = (cache: QueryClient, change: (workspaces: Workspace[]) => Workspace[]) =>
  changeRead<Workspace[]>(cache, queryKey, (workspaces) => workspaces && change(workspaces))
