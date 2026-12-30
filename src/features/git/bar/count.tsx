import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './branch-box.module.css'

interface CountProps {
  readonly icon: 'pull' | 'push'
  readonly count: number
}

/** How many commits come from the remote or go to it. */
export const Count: FC<CountProps> = ({ icon, count }) => (
  <span className={styles.count}>
    <Icon name={icon} />
    {count}
  </span>
)
