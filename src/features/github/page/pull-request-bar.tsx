import type { FC, ReactNode } from 'react'

import { Button, IconButton, Switch } from '@components/controls'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { Review } from '@ipc/types/review'
import type { PullRequestView } from '@records/pull-request'
import { count } from '@records/words'
import styles from '../github.module.css'
import { Refresh } from '../refresh'

interface PullRequestBarProps {
  /** Nothing until it is read. */
  readonly pull?: PullRequestRead
  readonly review?: Review
  readonly part: PullRequestView['part']
  readonly onPart: (part: PullRequestView['part']) => void
  /** Whether GitHub was not asked yet, so that nobody knows more. */
  readonly isWaiting: boolean
  readonly isFetching: boolean
  /** What leads through it. */
  readonly tours?: ReactNode
  readonly onSend: () => void
  readonly onAgain: () => Promise<unknown>
  readonly onGitHub: () => void
}

const notSentWords = (comments: number) => `${count(comments, 'comment')} not sent`

/** The parts of a pull request, what was not sent of its review, and what can be done with it. */
export const PullRequestBar: FC<PullRequestBarProps> = ({
  pull,
  review,
  part,
  onPart,
  isWaiting,
  isFetching,
  tours,
  onSend,
  onAgain,
  onGitHub
}) => {
  const notSent = review?.comments.length ?? 0
  return (
    <div className={styles.bar}>
      <Switch
        label="Part of the pull request"
        choices={[
          { id: 'overview', name: 'Overview' },
          { id: 'commits', name: 'Commits', count: pull?.commits.length },
          { id: 'files', name: 'Files', count: pull?.fileCount }
        ]}
        chosen={part}
        onChoose={onPart}
      />
      <p role="status" className={styles.doing}>
        {isWaiting && 'Asking GitHub…'}
        {notSent > 0 && <span className={styles.notSent}>{notSentWords(notSent)}</span>}
      </p>
      {tours}
      {pull?.state === 'open' && review && (
        <Button kind="primary" onPress={onSend}>
          Send review
        </Button>
      )}
      <Refresh isFetching={isFetching} onAgain={onAgain} />
      <IconButton icon="github" label="Open on GitHub" onPress={onGitHub} />
    </div>
  )
}
