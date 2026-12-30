import type { FC } from 'react'

import { Button, type ButtonProps, IconButton } from '../button'
import { Icon } from '../icon'
import styles from './banner.module.css'

/** The sign of each kind of message. Its colour comes from the sheet. */
const icons = { info: 'info', done: 'done', waiting: 'warning', failed: 'failed' } as const

export interface BannerProps {
  /** Something to know, something that worked, something that waits for the person, or something that failed. */
  readonly kind?: keyof typeof icons
  /** What it is, in a few words. */
  readonly title?: string
  /** What happened, and what the person can do. */
  readonly children?: string
  /** Tries again what failed. */
  readonly onRetry?: () => void
  /** What the person can choose between instead. */
  readonly actions?: readonly {
    readonly name: string
    readonly kind?: ButtonProps['kind']
    readonly onPress: () => void
  }[]
  /** For one that has said all that it is there for once it was read. */
  readonly onDismiss?: () => void
}

/** Says how something went, and is read out when it appears. */
export const Banner: FC<BannerProps> = ({ kind = 'failed', title, children, onRetry, actions = [], onDismiss }) => {
  const all: typeof actions = onRetry ? [{ name: 'Try again', onPress: onRetry }, ...actions] : actions
  return (
    <div role={kind === 'waiting' || kind === 'failed' ? 'alert' : 'status'} data-kind={kind} className={styles.banner}>
      <span className={styles.icon}>
        <Icon name={icons[kind]} />
      </span>
      <div className={styles.words}>
        {title && <p className={styles.title}>{title}</p>}
        {children && <p>{children}</p>}
        {all.length > 0 && (
          <div className={styles.actions}>
            {all.map(({ name, kind, onPress }) => (
              <Button key={name} kind={kind} onPress={onPress}>
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
      {onDismiss && (
        <div className={styles.dismiss}>
          <IconButton icon="close" label="Dismiss" onPress={onDismiss} />
        </div>
      )}
    </div>
  )
}
