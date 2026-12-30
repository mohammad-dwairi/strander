import type { FC } from 'react'

import styles from './marks.module.css'

interface ProgressProps {
  readonly part: number
  readonly whole: number
}

/** How much of something is done, as a line. The same stands in words beside it. */
export const Progress: FC<ProgressProps> = ({ part, whole }) => (
  <span aria-hidden className={styles.progress}>
    <span style={{ width: `${whole > 0 ? (100 * part) / whole : 0}%` }} />
  </span>
)
