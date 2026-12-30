import type { FrameState } from '../state'
import type { Leaving } from './leaving'

export type WorkspaceWays = ReturnType<typeof workspaceWaysOf>

/**
 * The ways to Home and between the workspaces. A window that is for a workspace alone never shows another one: what leads
 * elsewhere leads to another window there.
 */
export const workspaceWaysOf = (state: FrameState, { leave }: Leaving) => {
  const { workspace, isAlone, places, records, tasks, asks, onWorkspace } = state
  const { personalId } = records
  const { opening, saveAll } = tasks
  /** Goes to the window that is for a workspace alone, and opens one when there is none. */
  const enterNewWindow = (workspaceId: string) => {
    asks.setEnteredId(undefined)
    saveAll()
    opening.mutate({
      sought: { workspaceId, itemId: null },
      start: { workspaceId, projectId: null, tabId: null, codebaseId: null }
    })
  }
  /** Goes to the page of a workspace. What was open in it stays so. */
  const enterHere = (workspaceId: string) => {
    asks.setEnteredId(undefined)
    leave()
    onWorkspace(workspaceId, {})
  }
  /** Does something unless a workspace has a window of its own, which the person is led to then. */
  const unlessOpen = (workspaceId: string, otherwise: (id: string) => void) =>
    opening.mutate(
      { sought: { workspaceId, itemId: null } },
      { onSuccess: (isOpen) => !isOpen && otherwise(workspaceId) }
    )
  /** Goes to the page of Home, or to an item that is there. */
  const goToHome = (itemId?: string) => {
    if (workspace.isPersonal) {
      leave()
      return itemId ? places.openItem(itemId) : places.goHomeOf()
    }
    if (!personalId) {
      return
    }
    if (isAlone) {
      saveAll()
      return opening.mutate({
        sought: { workspaceId: null, itemId: itemId ?? null },
        start: { workspaceId: personalId, projectId: null, tabId: itemId ?? null, codebaseId: null }
      })
    }
    leave()
    onWorkspace(personalId, { itemId })
  }
  return {
    goToHome,
    enterHere,
    enterNewWindow,
    /** Asks in which window a workspace opens, once the person pressed it. */
    enter: (id: string) => unlessOpen(id, asks.setEnteredId),
    /** Goes to a workspace without a question, for who knows the keys. */
    goToWorkspace: (id: string, isInNew = false) => {
      asks.setSearchFor(undefined)
      if (id === personalId) {
        return goToHome()
      }
      if (id === workspace.id) {
        return
      }
      if (isInNew || isAlone) {
        return enterNewWindow(id)
      }
      unlessOpen(id, enterHere)
    },
    /** Goes to the page of the workspace itself, from what is open in it. */
    goToPage: () => {
      leave()
      places.goHomeOf()
    },
    openWorkspaceSettings: (id: string) => {
      asks.setSettingsOf(id)
      asks.setDialog('workspace-settings')
    }
  }
}
