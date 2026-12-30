import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import styles from './cards.module.css'

interface StartCardProps {
  readonly icon: ReactNode
  readonly name: string
  /** What the person gets by it. */
  readonly children: string
  readonly onPress: () => void
}

/** Something to begin with, where there is nothing yet. */
export const StartCard: FC<StartCardProps> = ({ icon, name, children, onPress }) => (
  <Button className={`${styles.press} ${styles.start}`} onPress={onPress}>
    <span className={styles.title}>
      {icon}
      <span>{name}</span>
    </span>
    <span className={styles.why}>{children}</span>
  </Button>
)
