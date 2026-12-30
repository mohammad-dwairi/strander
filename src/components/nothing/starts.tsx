import type { FC, ReactNode } from 'react'

import styles from './starts.module.css'

export interface StartsProps {
  /** Whether they stand closer to each other, where there are more than three. */
  readonly isDense?: boolean
  readonly children: ReactNode
}

/** The cards of what one can begin with, three beside each other where there is room. */
export const Starts: FC<StartsProps> = ({ isDense, children }) => (
  <div className={styles.starts} data-dense={isDense || undefined}>
    {children}
  </div>
)
