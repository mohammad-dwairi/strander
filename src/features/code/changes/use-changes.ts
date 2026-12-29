import { useMemo } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { type CodeFiles, codeTabId, type OpenFile, useOpenFile } from '@records/codebase'
import { useCommitted, useGitState } from '@records/git'
import { useRollback } from './use-rollback'

/** Whether both states of a file are known. Before the first commit there is nothing to read. */
const isReadBy = (head: string | null, before: string | null | undefined, now: string | undefined, isGone: boolean) =>
  (before !== undefined || !head) && (now !== undefined || isGone)

/** Why an open file cannot be shown. One that has its text says itself what is wrong with it. */
const failureOf = (file?: OpenFile) => (file?.editor ? undefined : file?.error)

/** What a file was in the last commit, and what the disk and the editor have of it now. */
const useBothStates = (codebase: CodebaseOfProject, path: string, files: CodeFiles) => {
  const { data: git, error: noGit } = useGitState(codebase)
  const change = git?.changes.find((change) => change.path === path)
  const isGone = change?.kind === 'removed'
  const { data: before, error: unread } = useCommitted(codebase, path, git?.head)
  const file = useOpenFile(files, codebase, path, git != null && !isGone)
  const text = file?.editor?.text()
  const now = useMemo(() => text?.toString(), [text])
  return {
    before,
    now,
    isGone,
    isChanged: change !== undefined,
    canWrite: !isGone && file?.canWrite === true,
    error: noGit ?? unread ?? (isGone ? undefined : failureOf(file)),
    isRead: git && isReadBy(git.head, before, now, isGone)
  }
}

/** What was changed in a file since the last commit, and what puts it back. */
export const useChanges = (codebase: CodebaseOfProject, path: string, files: CodeFiles) => {
  const id = codeTabId({ codebaseId: codebase.id, path })
  const { canWrite, isChanged, ...states } = useBothStates(codebase, path, files)
  const { before, now, isGone } = states
  // A file that is not in the last commit has nothing to go back to.
  const { rollback, hasRolledBack } = useRollback(id, files, before != null && canWrite)
  const isSame = !isGone && now === (before ?? '')
  return {
    ...states,
    id,
    rollback,
    hasRolledBack,
    // Git is asked every two seconds, and the text is newer than what it says.
    isUnchanged: isSame ? hasRolledBack || !isChanged : !isChanged && !rollback
  }
}
