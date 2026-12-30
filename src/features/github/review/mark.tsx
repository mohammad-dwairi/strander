import type { FC } from 'react'

import styles from './talk.module.css'

const marks = {
  resolved: 'Resolved',
  outdated: 'Outdated',
  'not-sent': 'Not sent',
  older: 'On an older commit'
} as const

interface MarkProps {
  readonly of: keyof typeof marks
}

/** What a comment says about itself. */
export const Mark: FC<MarkProps> = ({ of }) => (
  <span className={styles.mark} data-of={of}>
    {marks[of]}
  </span>
)
