import type { FC, ReactNode } from 'react'

import { Face } from '@components/face'
import styles from './talk.module.css'

interface SayingProps {
  /** Who said it: the name of the person at this Mac says "You" beside it. */
  readonly name?: string
  readonly by: 'own' | 'app' | 'other'
  /** When it was said, or what stands in the place of that. */
  readonly when: ReactNode
  /** What it says about itself, such as that it was not sent. */
  readonly marks?: ReactNode
  readonly children: ReactNode
  /** What can be done with it. */
  readonly actions?: ReactNode
}

/** What one person said, beside their face. */
export const Saying: FC<SayingProps> = ({ name, by, when, marks, children, actions }) => (
  <div className={styles.saying} data-is-own={by === 'own' || undefined}>
    <Face name={name} tone={by} />
    <div className={styles.who}>
      <strong>{by === 'own' ? 'You' : name}</strong>
      <span>
        {when}
        {marks}
      </span>
    </div>
    <div className={styles.words}>{children}</div>
    {actions && <div className={styles.does}>{actions}</div>}
  </div>
)
