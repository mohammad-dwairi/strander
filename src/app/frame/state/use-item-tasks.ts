import { saveTyped, type Typed } from '@app/typed'
import { usePinning } from '@features/pins'
import type { WindowStart } from '@ipc/types/window-start'
import { useOpenInApp } from '@records/codebase'
import { useSavePage } from '@records/copy'
import { useMove } from '@records/folder'
import { useCopyItem, useCreateItem, useImportPage } from '@records/item'
import { useOpenWindow } from '@records/window'
import type { OpenRecords } from './use-open-records'

export type ItemTasks = ReturnType<typeof useItemTasks>

/** What is under way with the items, whose failures stay in sight until the person goes elsewhere. */
export const useItemTasks = (typed: Typed, { here, project }: OpenRecords) => {
  const moving = useMove(here)
  const pinning = usePinning(here.workspaceId, project?.id ?? null)
  const copying = useCopyItem()
  const importing = useImportPage()
  const newScratch = useCreateItem()
  const inApp = useOpenInApp(typed.codeFiles)
  const opening = useOpenWindow()
  const savePage = useSavePage()
  const saveAll = () => saveTyped(typed)
  return {
    moving,
    pinning,
    copying,
    importing,
    newScratch,
    inApp,
    opening,
    savePage,
    /** Saves all that is typed, whatever it is typed in. */
    saveAll,
    /** Opens another window, which begins in the project on screen unless something else is said. */
    openWindow: (at: Partial<WindowStart>) => {
      // What is typed is there too.
      saveAll()
      opening.mutate({ start: { ...here, projectId: project?.id ?? null, tabId: null, codebaseId: null, ...at } })
    },
    /** Forgets what failed. */
    reset: () => {
      moving.reset()
      pinning.reset()
      copying.reset()
      importing.reset()
      opening.reset()
    }
  }
}
