import type { FC } from 'react'

import type { Count } from '@ipc/types/count'
import styles from './numbers.module.css'

interface WhoDidItProps {
  readonly total: Count
}

/** How much of the changes is of the person, and how much of AI apps. */
export const WhoDidIt: FC<WhoDidItProps> = ({ total: { person, apps } }) => (
  <div className={styles.who}>
    <p>
      {person} <span>by you</span>
    </p>
    <p>
      {apps} <span>by AI apps</span>
    </p>
    <div aria-hidden className={styles.share}>
      <i data-of="person" style={{ flexGrow: person }} />
      <i data-of="apps" style={{ flexGrow: apps }} />
    </div>
  </div>
)
