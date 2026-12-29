import type { FC } from 'react'

import { Button } from '../button'
import { Icon } from '../icon'
import styles from './banner.module.css'

export interface BannerProps {
  /** What went wrong, and what the person can do. */
  readonly children: string
  /** Tries again what failed. */
  readonly onRetry?: () => void
  /** What the person can choose between instead. */
  readonly actions?: readonly {
    readonly name: string
    readonly onPress: () => void
  }[]
}

/** Says that something failed, and is read out when it appears. */
export const Banner: FC<BannerProps> = ({ children, onRetry, actions = [] }) => {
  const all = onRetry ? [{ name: 'Try again', onPress: onRetry }, ...actions] : actions
  return (
    <div role="alert" className={styles.place}>
      <div className={styles.banner}>
        <span className={styles.icon}>
          <Icon name="warning" />
        </span>
        <p className={styles.words}>{children}</p>
        {all.length > 0 && (
          <div className={styles.actions}>
            {all.map(({ name, onPress }) => (
              <Button key={name} onPress={onPress}>
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
