import type { FC } from 'react'

import { Hint } from '@components/controls'
import styles from './ticket-card.module.css'

interface LabelsProps {
  readonly labels: readonly string[]
  /** How many there is room for. */
  readonly most: number
}

/** The first labels of a ticket, and how many more there are. All of them are told while the pointer rests on them. */
export const Labels: FC<LabelsProps> = ({ labels, most }) => {
  if (labels.length === 0) {
    return null
  }
  const left = labels.length - most
  return (
    <Hint text={labels.join(', ')} saysMore className={styles.labels}>
      {labels.slice(0, most).map((label) => (
        <span key={label} className={styles.label}>
          {label}
        </span>
      ))}
      {left > 0 && <span className={styles.left}>+{left}</span>}
    </Hint>
  )
}
