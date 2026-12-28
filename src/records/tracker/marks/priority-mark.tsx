import type { FC } from 'react'

import type { Priority } from '@ipc/types/priority'
import { priorityWords } from '../work'
import styles from './marks.module.css'

/** How many of its three bars are lit. */
const bars: Record<Priority, number> = {
  urgent: 3,
  high: 3,
  medium: 2,
  low: 1
}

interface PriorityMarkProps {
  readonly priority: Priority
}

/** A priority as bars that rise. Only the highest is said in words beside them, by who draws it. */
export const PriorityMark: FC<PriorityMarkProps> = ({ priority }) => (
  <svg
    role="img"
    aria-label={`${priorityWords[priority]} priority`}
    data-priority={priority}
    className={styles.priority}
    width="14"
    height="14"
    viewBox="0 0 14 14"
  >
    {[0, 1, 2].map((bar) => (
      <rect
        key={bar}
        data-lit={bar < bars[priority] || undefined}
        x={1 + bar * 4.5}
        y={8 - bar * 3.5}
        width="3"
        height={5 + bar * 3.5}
        rx="1"
      />
    ))}
  </svg>
)
