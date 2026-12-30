import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from '../results/search-dialog.module.css'
import type { Group } from './group'

interface FoundNothingProps {
  readonly groups: readonly Group[]
  /** Whether everything was looked through. */
  readonly isSettled: boolean
  /** How many rows there are. */
  readonly count: number
  /** What is said when there are none. */
  readonly nothing: string
  readonly error?: CommandError | null
  readonly onRetry: () => void
}

/** Why there is nothing, or less than there could be. */
export const FoundNothing: FC<FoundNothingProps> = ({ groups, isSettled, count, nothing, error, onRetry }) => {
  if (error) {
    return (
      <div className={styles.note}>
        <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
      </div>
    )
  }
  return (
    groups.length > 0 &&
    isSettled &&
    count === 0 && (
      <div className={styles.nothing}>
        <p>{nothing}</p>
        <p>
          {groups.some(({ isCut }) => isCut)
            ? 'Only the first 500,000 files were looked through.'
            : 'Try fewer letters, or another word.'}
        </p>
      </div>
    )
  )
}
