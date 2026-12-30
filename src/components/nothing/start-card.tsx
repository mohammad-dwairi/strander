import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import { type StartOf, StartPicture } from './start-picture'
import styles from './starts.module.css'

interface StartCardProps {
  readonly icon: ReactNode
  readonly name: string
  /** What the person gets by it. */
  readonly children: string
  /** What is drawn of it. Without one it is a line under the others. */
  readonly picture?: StartOf
  readonly onPress: () => void
}

/** Something to begin with, where there is nothing yet. */
export const StartCard: FC<StartCardProps> = ({ icon, name, children, picture, onPress }) => (
  <Button className={styles.card} data-line={!picture || undefined} onPress={onPress}>
    {picture && <StartPicture of={picture} />}
    <span className={styles.name}>
      {icon}
      <span>{name}</span>
    </span>
    <span className={styles.why}>{children}</span>
  </Button>
)
