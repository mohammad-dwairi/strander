import type { FC, ReactNode } from 'react'

import { Button, Icon } from '@components/controls'
import { Logo } from './logo'
import styles from './opening.module.css'

export interface StandingProps {
  /** Whether nothing is broken, so that it is not said in red. */
  readonly isCalm?: boolean
  readonly title: string
  readonly children: ReactNode
  readonly onRetry: () => void
}

/** Why there is no page, in the middle of the window, and the one thing that helps. */
export const Standing: FC<StandingProps> = ({ isCalm, title, children, onRetry }) => (
  <div role="alert" className={styles.standing}>
    {isCalm ? (
      <Logo size={48} />
    ) : (
      <span className={styles.failed}>
        <Icon name="failed" />
      </span>
    )}
    <h1 className={styles.title}>{title}</h1>
    <p className={styles.words}>{children}</p>
    <Button kind="primary" onPress={onRetry}>
      Try again
    </Button>
  </div>
)
