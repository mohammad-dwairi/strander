import type { FC } from 'react'

import styles from './cards.module.css'

interface BareProps {
  readonly title: string
  /** What comes here, or how. */
  readonly children: string
}

/** The place of something that is not there yet. */
export const Bare: FC<BareProps> = ({ title, children }) => (
  <div className={styles.bare}>
    <p className={styles.title}>{title}</p>
    <p>{children}</p>
  </div>
)
