import type { FC } from 'react'

import styles from './labels.module.css'

export interface LabelPillsProps {
  readonly labels: readonly string[]
}

/** The labels that something has, each on a ground of its own. */
export const LabelPills: FC<LabelPillsProps> = ({ labels }) => (
  <span className={styles.pills}>
    {labels.map((label) => (
      <span key={label} className={styles.pill}>
        {label}
      </span>
    ))}
  </span>
)
