import { useState } from 'react'

import type { CodeTarget, NewCodePlace } from '@features/code'
import { type CommitDraft, type HistoryView, wholeHistory } from '@records/git'

export type CodeAsks = ReturnType<typeof useCodeAsks>

/** What the person has under way in the code: what a dialog asks about, and what the panels keep for each codebase. */
export const useCodeAsks = () => {
  /** The commits that are being prepared, by their codebases. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, CommitDraft>>>({})
  /** What the person looks at in the commits of each codebase. */
  const [histories, setHistories] = useState<Readonly<Record<string, HistoryView>>>({})
  /** The ways of the folders that are open in each codebase. The next launch opens none of them. */
  const [openFolders, setOpenFolders] = useState<Readonly<Record<string, ReadonlySet<string>>>>({})
  const [unlinkedId, setUnlinkedId] = useState<string>()
  /** Where the file or the folder goes whose name is asked for. */
  const [newCode, setNewCode] = useState<NewCodePlace>()
  /** The file or folder of a codebase that gets another name, and those that go to the Trash. */
  const [renamed, setRenamed] = useState<CodeTarget>()
  const [deleted, setDeleted] = useState<readonly CodeTarget[]>()
  /** The way of the folder that was created last, to be shown. */
  const [newEntry, setNewEntry] = useState<{ readonly path: string }>()
  return {
    drafts,
    setDraft: (codebaseId: string, draft: CommitDraft) => setDrafts((all) => ({ ...all, [codebaseId]: draft })),
    histories,
    setHistory: (codebaseId: string, view: HistoryView) => setHistories((all) => ({ ...all, [codebaseId]: view })),
    /** Shows a commit among all of its codebase. */
    showInHistory: (codebaseId: string, commit: string) =>
      setHistories((all) => ({ ...all, [codebaseId]: { ...wholeHistory, commit } })),
    openFolders,
    changeFolders: (codebaseId: string, change: (open: ReadonlySet<string>) => ReadonlySet<string>) =>
      setOpenFolders((all) => {
        const before = all[codebaseId] ?? new Set()
        const open = change(before)
        return open === before ? all : { ...all, [codebaseId]: open }
      }),
    unlinkedId,
    setUnlinkedId,
    newCode,
    setNewCode,
    renamed,
    setRenamed,
    deleted,
    setDeleted,
    newEntry,
    setNewEntry
  }
}
