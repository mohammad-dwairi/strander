import type { LinkedFolder } from '@ipc/types/linked-folder'
import { codeTabId, foldersTo, isWithin, movedPath, nameOf } from '@records/codebase'

/** What is dragged in the tree of the linked folders. Nothing but that tree takes it. */
export const linkedEntryType = 'strander-linked-entry'

/** A file or a folder of a linked folder, by the way to it from there, which is empty for the linked folder itself. */
export interface EntryOnMac {
  readonly folderId: string
  readonly path: string
}

/** What went from one place to another. */
export interface EntryMove {
  readonly from: EntryOnMac
  readonly to: EntryOnMac
}

const PREFIX = 'folder:'

/** Where something is in the one tree that has every linked folder of a project: the id of that folder begins the way. */
export const treePathOf = ({ folderId, path }: EntryOnMac) => (path ? `${folderId}/${path}` : folderId)

export const entryAt = (treePath: string): EntryOnMac => {
  const slash = treePath.indexOf('/')
  return slash < 0
    ? { folderId: treePath, path: '' }
    : { folderId: treePath.slice(0, slash), path: treePath.slice(slash + 1) }
}

/** The id of the tab of a file. It is another one than that of a file with code, so that nothing looks for Git there. */
export const folderTabId = (entry: EntryOnMac) => PREFIX + treePathOf(entry)

/** The file whose tab has that id, or nothing for a tab of anything else. */
export const folderTabAt = (id?: string) => (id?.startsWith(PREFIX) ? entryAt(id.slice(PREFIX.length)) : undefined)

/** The id that a file has among those that are open in the window. */
export const fileIdOf = ({ folderId, path }: EntryOnMac) => codeTabId({ codebaseId: folderId, path })

/** Whether a file is an image that Strander draws, as its name says it. */
export const isImage = (path: string) => /\.(png|jpe?g|gif|webp)$/i.test(path)

/** The name of a linked folder, which is that of the folder itself. */
export const linkedName = ({ folder }: LinkedFolder) => nameOf(folder)

/** Where something is once an entry, which it is or is in, went elsewhere. */
export const movedEntry = (entry: EntryOnMac, { from, to }: EntryMove): EntryOnMac =>
  entry.folderId === from.folderId && isWithin(entry.path, from.path)
    ? { folderId: to.folderId, path: movedPath(entry.path, from.path, to.path) }
    : entry

const isIn = (entry: EntryOnMac, folder: EntryOnMac) =>
  entry.folderId === folder.folderId && isWithin(entry.path, folder.path)

/** Whether what went to the Trash took that entry along. */
export const isGoneWith = (entry: EntryOnMac, gone: readonly EntryOnMac[]) => gone.some((one) => isIn(entry, one))

/** Whether files and folders can go into a folder: not into themselves, and not where all of them are already. */
export const canMoveInto = (entries: readonly EntryOnMac[], into: EntryOnMac) =>
  !isGoneWith(into, entries) &&
  !entries.every(({ folderId, path }) => folderId === into.folderId && (foldersTo(path).at(-1) ?? '') === into.path)
