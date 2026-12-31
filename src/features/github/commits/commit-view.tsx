import type { FC } from 'react'

import { GitError } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommitOfPullRequest } from '@ipc/types/commit-of-pull-request'
import { shortHash } from '@records/git'
import { usePullRequestCommit } from '@records/pull-request'
import { FileColumns, FileDiff } from '../files'
import { CommitHead } from './commit-head'
import styles from './commits.module.css'

interface CommitViewProps {
  readonly codebase: CodebaseOfProject
  /** The commits of the pull request, the oldest first. */
  readonly commits: readonly CommitOfPullRequest[]
  readonly commit: CommitOfPullRequest
  /** The way of the chosen file, or nothing for the first one. */
  readonly path?: string
  readonly onPath: (path: string) => void
  /** Shows another commit, or the list of them. */
  readonly onOpen: (commit?: string) => void
  readonly now: Date
}

/** What one commit of a pull request says and changes. */
export const CommitView: FC<CommitViewProps> = ({ codebase, commits, commit, path, onPath, onOpen, now }) => {
  const { id } = commit
  const { data, error, refetch } = usePullRequestCommit(codebase, id)
  return (
    <section aria-label={`Commit ${shortHash(id)}`} className={styles.one}>
      <CommitHead commits={commits} commit={commit} read={data} onOpen={onOpen} now={now} />
      {error && (
        <div className={styles.problem}>
          <GitError error={error} actions={[{ name: 'Try again', onPress: () => void refetch() }]} />
        </div>
      )}
      {!error && !data && <p className={styles.note}>Asking GitHub…</p>}
      {data && (
        <FileColumns
          of="commit"
          files={data.changes.files}
          isCut={data.changes.isCut}
          path={path}
          onPath={onPath}
          diffOf={(file) => (
            <FileDiff
              key={file.path}
              codebase={codebase}
              base={data.changes.base}
              head={id}
              file={file}
              sides={{ before: 'Before', now: shortHash(id) }}
            />
          )}
        />
      )}
    </section>
  )
}
