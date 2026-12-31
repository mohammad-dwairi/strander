import { useState } from 'react'

import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import type { CodeFiles } from '@records/codebase'
import { type EntryOnMac, fileIdOf, treePathOf, useOpenLinkedFile } from '@records/linked-folder'
import { errorWords } from '@records/words'

/** Opens files in other apps, and keeps why the last one did not open for where the person pressed. */
export const useOpening = (files: CodeFiles, place?: LinkedFoldersOfProject) => {
  const task = useOpenLinkedFile()
  /** The way of the file in the tree, whose page asked for it, or the panel, in that project. */
  const [from, setFrom] = useState<{ readonly projectId: string; readonly where: string }>()
  return {
    open: async (entry: EntryOnMac, app: string, where = treePathOf(entry)) => {
      if (!place) {
        return
      }
      setFrom({ projectId: place.projectId, where })
      // The app reads it from the disk, so what is typed goes there first.
      await files.save(fileIdOf(entry))
      task.mutate({ folder: { ...place, id: entry.folderId }, path: entry.path, app })
    },
    problemIn: (where: string) =>
      task.error && from?.where === where && from.projectId === place?.projectId ? errorWords(task.error) : undefined,
    dismiss: task.reset
  }
}

export type Opening = ReturnType<typeof useOpening>
