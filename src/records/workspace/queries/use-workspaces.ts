import { useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { Workspace } from '@ipc/types/workspace'
import { queryKey } from './cache'

/** The person's own workspace is where they start and what they come back to, so the window calls it Home. */
const withHome = (workspaces: Workspace[]) =>
  workspaces.map((workspace) => (workspace.isPersonal ? { ...workspace, name: 'Home' } : workspace))

/** Every workspace: Home first, which is Personal, and then the oldest first. */
export const useWorkspaces = () => useQuery({ queryKey, queryFn: () => call('list_workspaces', {}), select: withHome })
