import type { FC } from 'react'

import type { usePullRequestStart } from '@records/pull-request'
import styles from '../github.module.css'
import { GitHubProblem } from '../problem'
import { StartWords } from './start-words'

interface BeginningProps {
  readonly start: ReturnType<typeof usePullRequestStart>
  readonly onTerminal: () => void
}

/** What GitHub says of the branch before there is a pull request of it, or why it cannot be asked. */
export const Beginning: FC<BeginningProps> = ({ start, onTerminal }) =>
  start.error ? (
    <GitHubProblem error={start.error} onAgain={() => void start.refetch()} onTerminal={onTerminal} />
  ) : (
    <p role="status" className={start.data && styles.start}>
      {start.data ? <StartWords start={start.data} /> : 'Asking GitHub…'}
    </p>
  )
