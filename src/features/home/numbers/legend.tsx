import type { FC } from 'react'

import styles from './numbers.module.css'

interface LegendProps {
  /** What the first colour of charts stands for, and the second. */
  readonly names: readonly [string, string]
}

export const Legend: FC<LegendProps> = ({ names: [first, second] }) => (
  <span className={styles.legend}>
    <i data-of="person" /> {first}
    <i data-of="apps" /> {second}
  </span>
)
