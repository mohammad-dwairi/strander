import type { FC, ReactNode } from 'react'

import { Button, Icon } from '@components/controls'
import styles from './nothing.module.css'

export interface NothingProps {
  /** An outline of what will be here, for a place where there was nothing yet. */
  readonly outline?: ReactNode
  /** Whether it is on a page, where the words have room beside the outline. */
  readonly isPage?: boolean
  /** Whether there is nothing to do, which is good news. */
  readonly isDone?: boolean
  readonly title: string
  /** What the place is for, or why there is nothing. */
  readonly children?: ReactNode
  /** What begins it. */
  readonly action?: { readonly name: string; readonly onPress: () => void }
}

/** What stands in a place that is empty: what will be there, or that all of it is done. */
export const Nothing: FC<NothingProps> = ({ outline, isPage, isDone, title, children, action }) => (
  <div className={styles.nothing} data-page={isPage}>
    {outline && (
      <div aria-hidden className={styles.outline}>
        {outline}
      </div>
    )}
    {isDone && (
      <span className={styles.done}>
        <Icon name="done" />
      </span>
    )}
    <div>
      <h3 className={styles.title}>{title}</h3>
      {children && <p className={styles.words}>{children}</p>}
      {action && (
        <div className={styles.action}>
          <Button kind="primary" onPress={action.onPress}>
            {action.name}
          </Button>
        </div>
      )}
    </div>
  </div>
)
