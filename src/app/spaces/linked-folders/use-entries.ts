import { useState } from 'react'

import type { CommandError } from '@ipc/types/command-error'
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
import { errorWords } from '@records/words'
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

  /** Why the last files did not all go, by the project that they are in. */
  const [problem, setProblem] = useState<{ readonly projectId: string; readonly words: string }>()
  const isHere = (folderId: string) => linked.some(({ id }) => id === folderId)
  const copiedHere = copied.filter(({ folderId }) => isHere(folderId))

  /** Goes along with files and folders that have another way now. */
  const follow = (all: readonly EntryMove[]) => {
    // What was in that folder already has the way that it had.
    const moves = all.filter(({ from, to }) => treePathOf(from) !== treePathOf(to))
    const now = (entry: EntryOnMac) => moves.reduce(movedEntry, entry)
    onMoved((id) => {
      const entry = folderTabAt(id)
      return entry ? folderTabId(now(entry)) : id
    })
    for (const { from } of moves) {
      files.dropFiles(from.folderId, (path) => isWithin(path, from.path))
    }
    change((open) => new Set([...open].map((path) => treePathOf(now(entryAt(path))))))
    setCopied((copied) => copied.map(now))
    show(all.at(-1)?.to)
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

  /** Moves or copies, and goes along with what went, also when the next ones went meanwhile. */
  const send = async (done: 'moved' | 'copied', entries: readonly EntryOnMac[], into: EntryOnMac) => {
    if (!place || entries.length === 0) {
      return
    }
    const { projectId } = place
    setProblem(undefined)
    try {
      const went = await (done === 'moved' ? moving : copying).mutateAsync({ project: place, entries, into })
      if (done === 'moved') {
        follow(went.done)
      } else {
        show(went.done.at(-1)?.to)
      }
      const words = notDoneWords(went, done)
      if (words) {
        setProblem({ projectId, words })
      }
    } catch (error) {
      setProblem({ projectId, words: errorWords(error as CommandError) })
    }
  }

  return {
    open,
    changeFolders: change,
    newEntry: newEntry && isHere(entryAt(newEntry.path).folderId) ? newEntry : undefined,
    follow,
    show,
    move: (entries: readonly EntryOnMac[], into: EntryOnMac) => void send('moved', entries, into),
    copy: setCopied,
    canPaste: copiedHere.length > 0,
    /** Copies what was copied last into a folder. */
    paste: (into: EntryOnMac) => void send('copied', copiedHere, into),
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
      setCopied((copied) => copied.filter((entry) => !isGoneWith(entry, gone)))
    },
    /** Why the last files did not move or were not copied. */
    problem: problem?.projectId === place?.projectId ? problem?.words : undefined,
    dismiss: () => setProblem(undefined)
  }
}

export type Entries = ReturnType<typeof useEntries>
