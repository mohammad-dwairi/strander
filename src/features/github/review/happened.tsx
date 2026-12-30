import type { FC, ReactNode } from 'react'

import { Icon, type IconName } from '@components/controls'
import { exactMoment, sentenceMoment } from '@records/words'
import styles from './talk.module.css'

interface HappenedProps {
  readonly icon: IconName
  readonly tone?: 'good' | 'waiting'
  readonly who: string
  readonly at: string
  readonly now: Date
  readonly children: ReactNode
}

/** Something that somebody did, in one line. */
export const Happened: FC<HappenedProps> = ({ icon, tone, who, at, now, children }) => (
  <p className={styles.happened}>
    <span data-tone={tone}>
      <Icon name={icon} />
    </span>
    <span>
      <strong>{who}</strong> {children}, <time title={exactMoment(at)}>{sentenceMoment(at, now)}</time>
    </span>
  </p>
)
