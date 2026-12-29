import type { ReactNode } from 'react'

import type { PinChoice } from '@ipc/types/pin-choice'
import type { PinPage } from '@ipc/types/pin-page'
import { usePins, useSetPin } from '@records/pin'
import { useWorkspaceName } from '@records/workspace'
import { PinItems } from './pin-items'

/** Pins what is in a project, or in the workspace itself without one, from any menu there. */
export const usePinning = (workspaceId: string, projectId: string | null) => {
  const workspaceName = useWorkspaceName(workspaceId) ?? ''
  const onHome = usePins({ workspaceId, projectId: null }).data
  const onPage = usePins({ workspaceId, projectId }).data
  const set = useSetPin()
  const pages: readonly PinPage[] = projectId ? ['project', 'home'] : ['home']
  const pinsOf = (page: PinPage) => (page === 'home' ? onHome : onPage) ?? []
  const change = (choice: Omit<PinChoice, 'workspaceId'>) => set.mutate({ workspaceId, ...choice })
  return {
    /** What the menu of the item or the tracker with that id offers. */
    menuOf: (id: string): ReactNode => (
      <PinItems
        workspaceName={workspaceName}
        pages={pages}
        isPinned={(page) => pinsOf(page).some((pin) => pin.id === id)}
        onPin={(page, isPinned) => change({ projectId, id, page, isPinned })}
      />
    ),
    error: set.error,
    reset: set.reset
  }
}
