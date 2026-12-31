import { useState } from 'react'

import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { type EntryOnMac, treePathOf, useOpenLinkedFile } from '@records/linked-folder'
import { errorWords } from '@records/words'

/** Opens files in other apps, and keeps why the last one did not open for where the person pressed. */
export const useOpening = (place?: LinkedFoldersOfProject) => {
  const task = useOpenLinkedFile()
  /** The way of the file in the tree, whose page asked for it, or the panel. */
  const [from, setFrom] = useState<string>()
  return {
    open: ({ folderId, path }: EntryOnMac, app: string, from = treePathOf({ folderId, path })) => {
      if (place) {
        setFrom(from)
        task.mutate({ folder: { ...place, id: folderId }, path, app })
      }
    },
    problemIn: (where: string) => (task.error && from === where ? errorWords(task.error) : undefined),
    dismiss: task.reset
  }
}

export type Opening = ReturnType<typeof useOpening>
