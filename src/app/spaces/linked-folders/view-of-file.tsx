import { LinkedFileActions, LinkedFileFacts, LinkedFilePage } from '@features/linked-folders'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { type CodeFiles, foldersTo } from '@records/codebase'
import { type EntryOnMac, fileIdOf, folderTabId, isImage, linkedName, treePathOf } from '@records/linked-folder'
import type { Opening } from './use-opening'

export interface ViewOfFileOptions {
  /** The id of its tab. */
  readonly id: string
  readonly file: EntryOnMac & { readonly folder: LinkedFolder }
  readonly place: LinkedFoldersOfProject
  readonly files: CodeFiles
  readonly opening: Opening
  /** Opens a text, by its id among those that are open, in the app with that identifier. */
  readonly onOpenIn: (id: string, app: string) => void
  /** Shows something in the tab of something else. */
  readonly onInstead: (id: string, next: string) => void
}

/** What each part of the window shows of a file of a linked folder. */
export const viewOfFile = ({ id, file, place, files, opening, onOpenIn, onInstead }: ViewOfFileOptions) => {
  const { folder, folderId, path } = file
  const fileId = fileIdOf(file)
  const treePath = treePathOf(file)
  const of = { folder: { ...place, id: folderId }, path }
  const shared = {
    ...of,
    files,
    onOpenIn: (app: string) => onOpenIn(fileId, app),
    onOpen: (app: string) => void opening.open(file, app)
  }
  return {
    isOpen: true,
    /** The id that it has among the files that are open. */
    fileId,
    /** Where it is, from its linked folder. */
    path: { of: linkedName(folder), path },
    way: [linkedName(folder), ...path.split('/')],
    facts: <LinkedFileFacts {...of} files={files} />,
    page: (
      <LinkedFilePage
        // From one image to the next beside it the page stays, and the focus with it.
        key={isImage(path) ? `images of ${folderId}/${foldersTo(path).at(-1) ?? ''}` : id}
        {...shared}
        of={linkedName(folder)}
        onInstead={(path) => onInstead(id, folderTabId({ folderId, path }))}
        problem={opening.problemIn(treePath)}
        onDismiss={opening.dismiss}
      />
    ),
    actions: <LinkedFileActions {...shared} />
  }
}

/** The same, or nothing but that the tab is of something else. */
export type FileView = Partial<ReturnType<typeof viewOfFile>> & { readonly isOpen: boolean }
