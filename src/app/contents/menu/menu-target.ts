import { SCRATCHES } from '@app/places'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import { pathTo } from '@records/folder'
import { HOME } from '../tree/fixed-rows'

/** What a menu is about: a folder, an item, the group of the scratches, or all that is open. */
export type MenuTarget = { readonly folder: Folder } | { readonly item: ItemSummary } | 'scratches' | 'all'

/** What the menu of a row is about, or nothing for a row of what is gone. */
export const targetOf = (
  id: string | undefined,
  folders: readonly Folder[],
  items: readonly ItemSummary[]
): MenuTarget | undefined => {
  if (id === undefined || id === HOME) {
    return 'all'
  }
  if (id === SCRATCHES) {
    return 'scratches'
  }
  const folder = folders.find((one) => one.id === id)
  if (folder) {
    return { folder }
  }
  const item = items.find((one) => one.id === id)
  return item && { item }
}

/** What "Expand all" and "Collapse all" of a menu are about: the folder and all in it, or everything. */
export const foldersOf = (target: MenuTarget, folders: readonly Folder[], all: readonly string[]) => {
  if (target === 'all') {
    return all
  }
  if (target === 'scratches' || 'item' in target) {
    return []
  }
  const { id } = target.folder
  return folders.filter((one) => pathTo(folders, one.id).some((up) => up.id === id)).map((one) => one.id)
}
