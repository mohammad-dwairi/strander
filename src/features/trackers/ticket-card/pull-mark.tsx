import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Said } from '@records/pull-request'
import styles from './ticket-card.module.css'

interface PullMarkProps {
  /** Nothing when it was not read. */
  readonly said?: Said
}

/** How far a pull request is, as a sign in its colour. */
export const PullMark: FC<PullMarkProps> = ({ said }) => (
  <span data-tone={said?.tone} className={styles.pullMark}>
    <Icon name={said?.icon ?? 'pull-request'} />
  </span>
)
