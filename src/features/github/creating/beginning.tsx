import type { FC, ReactNode } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import type { usePullRequestStart } from '@records/pull-request'
import { errorWords } from '@records/words'
import { GitHubProblem } from '../problem'
import styles from './new-pull-request.module.css'
import { StartWords } from './start-words'

interface BeginningProps {
  readonly start: ReturnType<typeof usePullRequestStart>
  /** Why GitHub did not create it. */
  readonly problem: CommandError | null
  /** Why nothing was pushed, where that comes first. */
  readonly pushing: ReactNode
  readonly onTerminal: () => void
}

/** What stands in the way of a pull request, or nothing. */
export const Beginning: FC<BeginningProps> = ({ start: { data, error, refetch }, problem, pushing, onTerminal }) => (
  <>
    {problem && <Banner>{errorWords(problem)}</Banner>}
    {error ? (
      <GitHubProblem error={error} onAgain={() => void refetch()} onTerminal={onTerminal} />
    ) : (
      data?.is !== 'ready' && (
        <p role="status" className={styles.start}>
          {data ? <StartWords start={data} /> : 'Asking GitHub…'}
        </p>
      )
    )}
    {data?.is === 'notPushed' && pushing}
  </>
)
