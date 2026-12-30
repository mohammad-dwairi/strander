import type { FC } from 'react'

import styles from './thin-line.module.css'

/** Runs along an edge of what was pressed while that takes longer. It says nothing: words or a state beside it do. */
export const ThinLine: FC<{ readonly at?: 'top' | 'bottom' }> = ({ at = 'bottom' }) => (
  <span aria-hidden data-at={at} className={styles.line} />
)
