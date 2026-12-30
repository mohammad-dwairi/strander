import type { FC } from 'react'

import { Banner } from '@components/controls'
import { Nothing } from '@components/nothing'
import { usePullRequests } from '@records/pull-request'
import { errorWords, sentenceMoment } from '@records/words'
import styles from '../github.module.css'
import { GitHubProblem } from '../problem'
import { PullRequestList } from './pull-request-list'
import type { PullRequestPanelProps } from './pull-request-panel'

export const Listed: FC<Pick<PullRequestPanelProps, 'codebase' | 'openNumber' | 'onOpen' | 'onTerminal' | 'now'>> = ({
  codebase,
  openNumber,
  onOpen,
  onTerminal,
  now
}) => {
  const { data, error, dataUpdatedAt, refetch, isPending } = usePullRequests(codebase)
  const read = data && sentenceMoment(new Date(dataUpdatedAt).toISOString(), now)
  const again = () => void refetch()
  const isEmpty = data && data.waiting.length + data.own.length + data.others.length === 0
  return (
    <>
      {error &&
        (data ? (
          // What was read last still helps.
          <div className={styles.problem}>
            <Banner onRetry={again}>{`${errorWords(error)} You see the pull requests as they were ${read}.`}</Banner>
          </div>
        ) : (
          <GitHubProblem error={error} onAgain={again} onTerminal={onTerminal} />
        ))}
      <p role="status" className={styles.note}>
        {isPending && 'Asking GitHub…'}
      </p>
      {isEmpty && (
        <div className={styles.empty}>
          <Nothing isDone title="No open pull requests">
            Commit on a branch and push it, then you can create one here.
          </Nothing>
        </div>
      )}
      {data && !isEmpty && <PullRequestList list={data} openNumber={openNumber} onOpen={onOpen} now={now} />}
      {data?.isCut && (
        <p className={styles.note}>There are more than these. The menu above opens all of them on GitHub.</p>
      )}
      {data && !error && <p className={`${styles.note} ${styles.small}`}>Read {read}</p>}
    </>
  )
}
