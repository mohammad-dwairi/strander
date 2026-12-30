import type { FC, ReactNode } from 'react'

import styles from './empty-row.module.css'

export interface EmptyRowProps {
  /** Such as "No trackers yet." */
  readonly says: string
  /** The button that begins it. */
  readonly children: ReactNode
}

/** One row in the place of a list with nothing in it, on a page that has more than this list. */
export const EmptyRow: FC<EmptyRowProps> = ({ says, children }) => (
  <div className={styles.row}>
    <p>{says}</p>
    {children}
  </div>
)
