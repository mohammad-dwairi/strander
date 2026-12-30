import type { FC } from 'react'

import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useCommit } from '@records/git'
import { GitError } from '../problem'
import { About } from './about'
import { Files } from './files'
import styles from './history-panel.module.css'

export interface CommitDetailsProps {
  readonly codebase: CodebaseOfProject
  /** The hash of the chosen commit, or nothing before there is one. */
  readonly commit?: string
  readonly now: Date
  /** Shows what the commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void
}

/** The files that a commit changed, and what it says. */
export const CommitDetails: FC<CommitDetailsProps> = ({ codebase, commit, now, onOpen }) => {
  const { data, error } = useCommit(codebase, commit)
  return (
    <section aria-label="Commit details" className={styles.details}>
      {!commit && <p className={styles.note}>Select a commit to see what it changed.</p>}
      {error && (
        <div className={styles.problem}>
          <GitError error={error} />
        </div>
      )}
      {data && (
        <>
          <Files read={data} onOpen={(path) => onOpen(data.commit.id, path)} />
          <About key={data.commit.id} read={data} now={now} />
        </>
      )}
    </section>
  )
}
