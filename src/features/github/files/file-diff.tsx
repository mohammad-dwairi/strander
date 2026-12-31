import type { FC } from 'react'

import { type DiffNotes, DiffView } from '@components/code'
import { GitError } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { nameOf } from '@records/codebase'
import { usePullRequestFile } from '@records/pull-request'
import styles from './files.module.css'

interface FileDiffProps {
  readonly codebase: CodebaseOfProject
  readonly base: string
  readonly head: string
  readonly file: FileOfPullRequest
  /** What stands over each side. */
  readonly sides: { readonly before: string; readonly now: string }
  readonly notes?: DiffNotes
}

/** What was changed in a file between two commits on GitHub. */
export const FileDiff: FC<FileDiffProps> = ({ codebase, base, head, file, sides: { before, now }, notes }) => {
  const { data, error, refetch } = usePullRequestFile(codebase, { base, head }, file)
  if (error) {
    return (
      <div className={styles.problem}>
        <GitError error={error} actions={[{ name: 'Try again', onPress: () => void refetch() }]} />
      </div>
    )
  }
  if (!data) {
    return <p className={styles.note}>Asking GitHub…</p>
  }
  return (
    <DiffView
      name={nameOf(file.path)}
      before={data.before ?? ''}
      now={data.after ?? ''}
      sides={{ before: file.pathBefore ? `${before}, ${file.pathBefore}` : before, now }}
      notes={notes}
    />
  )
}
