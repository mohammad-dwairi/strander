import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import styles from './starts.module.css'

interface StartCardProps {
  readonly icon: ReactNode
  readonly name: string
  /** What the person gets by it. */
  readonly children: string
  /** Whether it takes the place of two. */
  readonly isWide?: boolean
  readonly onPress: () => void
}

/** Something to begin with, where there is nothing yet. */
export const StartCard: FC<StartCardProps> = ({ icon, name, children, isWide, onPress }) => (
  <Button className={styles.card} data-wide={isWide || undefined} onPress={onPress}>
    <span className={styles.name}>
      {icon}
      <span>{name}</span>
    </span>
    <span className={styles.why}>{children}</span>
  </Button>
)
