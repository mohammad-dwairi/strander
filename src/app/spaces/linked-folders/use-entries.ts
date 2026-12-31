import { useState } from 'react'

import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { type CodeFiles, foldersTo, isWithin } from '@records/codebase'
import {
  entryAt,
  type EntryMove,
  type EntryOnMac,
  folderTabAt,
  folderTabId,
  isGoneWith,
  movedEntry,
  treePathOf,
  useCopyEntries,
  useMoveEntries
} from '@records/linked-folder'
import { notDoneWords } from './not-done-words'
import { useOpenFolders } from './use-open-folders'

export interface EntriesOptions {
  readonly place?: LinkedFoldersOfProject
  readonly linked: readonly LinkedFolder[]
  readonly files: CodeFiles
  /** Closes the tabs of what went to the Trash. */
  readonly onGone: (isGone: (id?: string) => boolean) => void
  /** Gives the tabs of what has another way now their new ids. */
  readonly onMoved: (nameOf: (id: string) => string) => void
}

/** The files and folders in the tree: which are open, which were copied, and what becomes of them when they move or go. */
export const useEntries = ({ place, linked, files, onGone, onMoved }: EntriesOptions) => {
  const { open, change } = useOpenFolders(linked)
  /** What the person copied last, to be pasted here. The clipboard of the Mac knows nothing of it. */
  const [copied, setCopied] = useState<readonly EntryOnMac[]>([])
  /** What was created, moved or named last, which comes into sight. */
  const [newEntry, setNewEntry] = useState<{ readonly path: string }>()
  const moving = useMoveEntries(files)
  const copying = useCopyEntries(files)

  /** Goes along with files and folders that have another way now. */
  const follow = (moves: readonly EntryMove[]) => {
    const now = (entry: EntryOnMac) => moves.reduce(movedEntry, entry)
    onMoved((id) => {
      const entry = folderTabAt(id)
      return entry ? folderTabId(now(entry)) : id
    })
    for (const { from } of moves) {
      files.dropFiles(from.folderId, (path) => isWithin(path, from.path))
    }
    change((open) => new Set([...open].map((path) => treePathOf(now(entryAt(path))))))
    setCopied(copied.map(now))
    show(moves.at(-1)?.to)
  }
  /** Brings something new into sight. */
  const show = (entry?: EntryOnMac) => {
    if (entry) {
      const path = treePathOf(entry)
      const way = foldersTo(path)
      change((open) => new Set([...open, ...way]))
      setNewEntry({ path })
    }
  }

  return {
    open,
    changeFolders: change,
    newEntry,
    follow,
    show,
    move: (entries: readonly EntryOnMac[], into: EntryOnMac) => {
      if (place) {
        copying.reset()
        moving.mutate({ project: place, entries, into }, { onSuccess: ({ done }) => follow(done) })
      }
    },
    copy: setCopied,
    canPaste: copied.length > 0,
    /** Copies what was copied last into a folder. */
    paste: (into: EntryOnMac) => {
      if (place && copied.length > 0) {
        moving.reset()
        copying.mutate({ project: place, entries: copied, into }, { onSuccess: ({ done }) => show(done.at(-1)?.to) })
      }
    },
    /** Closes what is open of files and folders that are gone, in the Trash or with their linked folder. */
    forget: (gone: readonly EntryOnMac[]) => {
      onGone((id) => {
        const entry = folderTabAt(id)
        return entry !== undefined && isGoneWith(entry, gone)
      })
      for (const { folderId, path } of gone) {
        files.dropFiles(folderId, (one) => isWithin(one, path))
      }
      change((open) => new Set([...open].filter((path) => !isGoneWith(entryAt(path), gone))))
      setCopied(copied.filter((entry) => !isGoneWith(entry, gone)))
    },
    /** Why the last files did not move or were not copied. */
    problem: notDoneWords(moving, 'moved') ?? notDoneWords(copying, 'copied'),
    dismiss: () => {
      moving.reset()
      copying.reset()
    }
  }
}

export type Entries = ReturnType<typeof useEntries>
