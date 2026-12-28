import { v7 as newId } from 'uuid'

import type { ItemTask, Listed } from '@app/contents'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import { idsIn } from '@records/folder'
import { copyName, detailsOf, emptyDetails, nextScratchName } from '@records/item'
import type { FrameState } from '../state/use-frame-state'
import type { ItemWays } from './item-ways'
import type { Leaving } from './leaving'

/** What makes something new, and what the menu of an item does with it. */
export const creatingOf = (
  state: FrameState,
  { leave }: Leaving,
  { openItem, openHere, present }: ItemWays,
  openBeside: (id: string) => void
) => {
  const { workspace, records, tasks, asks, writings, onWorkspace } = state
  const { here, personalId, ofPersonal, folderList, itemList } = records
  const { newScratch, importing, copying, moving } = tasks
  const createScratch = () => {
    if (newScratch.isPending || !personalId) {
      return
    }
    const details = emptyDetails(nextScratchName(ofPersonal.data ?? []), 'scratch')
    newScratch.mutate(
      { workspaceId: personalId, projectId: null, id: newId(), folderId: null, details },
      {
        onSuccess: ({ id }) => {
          if (workspace.isPersonal) {
            return openItem(id)
          }
          leave()
          onWorkspace(personalId, id)
        }
      }
    )
  }
  /** Asks for a file of HTML, makes a page of it and goes there. */
  const importPage = (folderId: string | null) => {
    if (importing.isPending) {
      return
    }
    importing.mutate({ ...here, id: newId(), folderId }, { onSuccess: (page) => page && openHere(page.id) })
  }
  /** Creates a copy of an item right after it, and goes there. */
  const copy = ({ id, kind, folderId, title }: ItemSummary) => {
    if (copying.isPending) {
      return
    }
    const writing = writings.all().get(id)
    const isScratch = kind === 'scratch'
    const beside = idsIn(folderList, itemList, folderId, isScratch)
    const beforeId = beside[beside.indexOf(id) + 1] ?? null
    copying.mutate(
      {
        from: { ...here, id },
        typed: writing && detailsOf(writing.draft, writing.saved.title),
        id: newId(),
        title: isScratch ? nextScratchName(itemList) : copyName(title, itemList),
        folderId
      },
      {
        onSuccess: (created) => {
          openHere(created.id)
          if (beforeId) {
            const what = { type: 'item', id: created.id, name: created.details.title, from: folderId } as const
            moving.move(what, { to: folderId, beforeId })
          }
        }
      }
    )
  }
  return {
    createScratch,
    importPage,
    create: (what: Listed, folder?: Folder) => {
      if (what === 'scratch') {
        return createScratch()
      }
      if (what === 'page') {
        return importPage(folder?.id ?? null)
      }
      asks.setNewIn(folder)
      asks.setDialog(`new-${what}`)
    },
    doWithItem: (task: ItemTask, item: ItemSummary) => {
      if (task === 'copy') {
        return copy(item)
      }
      if (task === 'present') {
        return present(item.id)
      }
      if (task === 'openBeside') {
        return openBeside(item.id)
      }
      asks.setChosenId(item.id)
      asks.setDialog(`${task}-item`)
    }
  }
}
