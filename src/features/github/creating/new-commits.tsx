import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { CommitToMerge } from '@ipc/types/commit-to-merge'
import { shortHash } from '@records/git'
import styles from './new-pull-request.module.css'

interface NewCommitsProps {
  readonly commits: readonly CommitToMerge[]
  /** How many there are, of which these are the first. */
  readonly count: number
}

export const NewCommits: FC<NewCommitsProps> = ({ commits, count }) => (
  <section>
    <h2 className={styles.heading}>Commits</h2>
    <ol aria-label="Commits" className={styles.rows}>
      {commits.map(({ id, subject }) => (
        <li key={id} className={styles.commit}>
          <Icon name="commit" />
          <span className={styles.subject} title={subject}>
            {subject}
          </span>
          <code>{shortHash(id)}</code>
        </li>
      ))}
      {count > commits.length && <li className={styles.commit}>And {count - commits.length} more</li>}
    </ol>
  </section>
)
