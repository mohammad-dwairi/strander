import type { FC } from 'react'

import styles from '../live.module.css'

/** How many lines there are below those that are shown. */
export const MoreLines: FC<{ count: number }> = ({ count }) => (
  <p className={styles.rest}>
    {count.toLocaleString('en')} more {count === 1 ? 'line' : 'lines'}
  </p>
)
