import type { FC } from 'react'

import type { PullRequestRead } from '@ipc/types/pull-request-read'
import { shortHash } from '@records/git'
import { exactMoment, momentWords } from '@records/words'
import styles from '../github.module.css'

interface CommitsProps {
  readonly pull: PullRequestRead
  readonly now: Date
}

export const Commits: FC<CommitsProps> = ({ pull: { commits }, now }) => (
  <div className={styles.scroll}>
    <ol aria-label="Commits" className={styles.commits}>
      {commits.map(({ id, subject, author, authoredAt }) => (
        <li key={id}>
          <span className={styles.subject}>{subject}</span>
          <span className={styles.quiet}>{author}</span>
          <time dateTime={authoredAt} title={exactMoment(authoredAt)}>
            {momentWords(authoredAt, now)}
          </time>
          <code>{shortHash(id)}</code>
        </li>
      ))}
    </ol>
  </div>
)
