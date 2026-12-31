import type { FC } from 'react'
import { ListBox, ListBoxItem } from 'react-aria-components'

import type { CommitOfPullRequest } from '@ipc/types/commit-of-pull-request'
import { shortHash } from '@records/git'
import { exactMoment, momentWords } from '@records/words'
import styles from './commits.module.css'

interface CommitsProps {
  readonly commits: readonly CommitOfPullRequest[]
  readonly now: Date
  readonly onOpen: (commit: string) => void
}

/** The commits of a pull request, the oldest first. One that is pressed shows what it changes. */
export const Commits: FC<CommitsProps> = ({ commits, now, onOpen }) => (
  <ListBox aria-label="Commits" className={styles.commits} onAction={(id) => onOpen(String(id))}>
    {commits.map(({ id, subject, author, authoredAt }) => (
      <ListBoxItem key={id} id={id} textValue={subject} className={styles.commit}>
        <span className={styles.subject}>{subject}</span>
        <span>{author}</span>
        <time dateTime={authoredAt} title={exactMoment(authoredAt)}>
          {momentWords(authoredAt, now)}
        </time>
        <code>{shortHash(id)}</code>
      </ListBoxItem>
    ))}
  </ListBox>
)
