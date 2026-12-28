import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from './failure.module.css'

export interface FailureProps {
  /** Nothing is drawn without one. */
  readonly error?: CommandError | null
  readonly onRetry?: () => void
}

/** Why something failed, above what is on the page. */
export const Failure: FC<FailureProps> = ({ error, onRetry }) =>
  error && (
    <div className={styles.failure}>
      <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
    </div>
  )
