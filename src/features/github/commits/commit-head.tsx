import { type FC, useRef } from 'react'

import { Button, CopyButton, IconButton } from '@components/controls'
import type { CommitOfPullRequest } from '@ipc/types/commit-of-pull-request'
import type { CommitOnGitHub } from '@ipc/types/commit-on-github'
import { shortHash } from '@records/git'
import { exactMoment, sentenceMoment } from '@records/words'
import styles from './commits.module.css'

interface CommitHeadProps {
  readonly commits: readonly CommitOfPullRequest[]
  readonly commit: CommitOfPullRequest
  /** Nothing until it is read. */
  readonly read?: CommitOnGitHub
  readonly onOpen: (commit?: string) => void
  readonly now: Date
}

/** What a commit says, whose it is, and the way to the ones beside it. */
export const CommitHead: FC<CommitHeadProps> = ({ commits, commit, read, onOpen, now }) => {
  const { id, author, authoredAt } = commit
  const hash = useRef<HTMLElement>(null)
  const at = commits.findIndex((one) => one.id === id)
  // GitHub cuts the first line of a long one, and the message has all of it.
  const [subject, ...rest] = (read?.message ?? commit.subject).split('\n')
  const more = rest.join('\n').trim()
  return (
    <header className={styles.head}>
      <div className={styles.ways}>
        <Button kind="quiet" icon="left" onPress={() => onOpen()}>
          All commits
        </Button>
        <span className={styles.place}>{`${at + 1} of ${commits.length}`}</span>
        <IconButton
          icon="chevron-left"
          label="Previous commit"
          isDisabled={at === 0}
          onPress={() => onOpen(commits[at - 1].id)}
        />
        <IconButton
          icon="chevron-right"
          label="Next commit"
          isDisabled={at === commits.length - 1}
          onPress={() => onOpen(commits[at + 1].id)}
        />
      </div>
      <h2 className={styles.message}>{subject}</h2>
      {more && (
        <p tabIndex={0} className={styles.rest}>
          {more}
        </p>
      )}
      <p className={styles.by}>
        <span>
          {author}, <time title={exactMoment(authoredAt)}>{sentenceMoment(authoredAt, now)}</time>,
        </span>
        <code ref={hash}>{shortHash(id)}</code>
        <CopyButton label="Copy hash" text={id} shown={hash} />
        {read?.isMerge && <span>Merge commit, compared with its first parent.</span>}
      </p>
    </header>
  )
}
