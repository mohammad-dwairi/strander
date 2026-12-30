import type { FC } from 'react'

import type { ColumnMeaning } from '@ipc/types/column-meaning'
import styles from './marks.module.css'

export interface StateMarkProps {
  readonly meaning: ColumnMeaning
  /** Whether it is under way and past the first column of that, as in a review. */
  readonly isFurther?: boolean
}

/** How far a ticket is, as a circle that fills up. The name of its column stands beside it or in what it is in. */
export const StateMark: FC<StateMarkProps> = ({ meaning, isFurther }) => (
  <svg
    aria-hidden
    data-meaning={meaning}
    className={styles.mark}
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="8" cy="8" r={meaning === 'done' ? 6 : 5.5} />
    {meaning === 'doing' && (
      <path d={isFurther ? 'M8 5a3 3 0 1 1-3 3H8Z' : 'M8 5a3 3 0 0 1 0 6Z'} fill="currentColor" stroke="none" />
    )}
    {meaning === 'done' && <path d="M5.3 8.2l1.9 1.9 3.6-4" />}
  </svg>
)
