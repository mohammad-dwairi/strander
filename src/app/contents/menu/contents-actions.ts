import type { ReactNode } from 'react'

import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Listed } from '../lists/lists'
import type { FolderTask } from './folder-dialogs'

/** What is done with an item from its row. */
export type ItemTask = 'openBeside' | 'present' | 'rename' | 'copy' | 'delete'

/** What can be done with the contents, wherever it is asked for. */
export interface ContentsActions {
  readonly onOpen: (id: string) => void
  /** Creates a plan, a document or a canvas in what is open, in a folder of it, and a scratch in Personal. */
  readonly onCreate: (what: Listed, folder?: Folder) => void
  /** Does something with folders that asks first. */
  readonly onTask: (task: FolderTask) => void
  readonly onItem: (task: ItemTask, item: ItemSummary) => void
  /** Sorts what is in a folder by name, or at the top level when it is null. */
  readonly onSort: (id: string | null) => void
  /** What the menu of an item offers to pin it to a home page. */
  readonly pinsOf: (id: string) => ReactNode
}
