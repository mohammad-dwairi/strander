import type { QueryClient } from '@tanstack/react-query'

import type { Item } from '@ipc/types/item'
import type { ItemDetails } from '@ipc/types/item-details'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { OnePlace } from '@ipc/types/one-place'
import { changeRead } from '@records/saving'

export const itemsKey = ({ workspaceId, projectId }: OnePlace) => ['items', workspaceId, projectId]

export const itemKey = ({ workspaceId, projectId, id }: ItemOfPlace) => ['item', workspaceId, projectId, id]

/** Writes an item that the core answered with into what is read already. */
export const writeItem = async (cache: QueryClient, workspaceId: string, item: Item) => {
  const place = { workspaceId, projectId: item.projectId, id: item.id }
  const inList = (items?: ItemSummary[]) => {
    const before = items?.find(({ id }) => id === item.id)
    const summary: ItemSummary = {
      id: item.id,
      // A move that is under way is newer than the answer to a save.
      folderId: before ? before.folderId : item.folderId,
      place: before ? before.place : item.place,
      kind: item.details.content.kind,
      title: item.details.title,
      revision: item.revision,
      linked: before?.linked ?? [],
      hasNewVersion: before?.hasNewVersion ?? false,
      hasNewAnswer: before?.hasNewAnswer ?? false,
      updatedAt: item.updatedAt
    }
    return before ? items!.map((other) => (other === before ? summary : other)) : items && [...items, summary]
  }
  await Promise.all([changeRead(cache, itemKey(place), () => item), changeRead(cache, itemsKey(place), inList)])
}

/** Reads again what a deletion touched, whether it was made or refused. */
export const readAfterDeletion = (cache: QueryClient, item: ItemOfPlace, isDeleted: boolean) => {
  const queryKey = itemKey(item)
  if (isDeleted) {
    cache.removeQueries({ queryKey })
  }
  return Promise.all([
    cache.invalidateQueries({ queryKey: itemsKey(item) }),
    !isDeleted && cache.invalidateQueries({ queryKey })
  ])
}

/** What is copied: an item, and what is typed in it when that is newer than what the core has. */
export interface Copy {
  readonly from: ItemOfPlace
  readonly typed?: ItemDetails
  /** The id and the name of the copy. */
  readonly id: string
  readonly title: string
  readonly folderId: string | null
}

/** Reads the items of a place again after something else than an item changed where they are. */
export const readItemsAgain = (cache: QueryClient, place: OnePlace) =>
  cache.invalidateQueries({ queryKey: itemsKey(place) })
