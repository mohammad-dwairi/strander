import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { RecentItem } from '@ipc/types/recent-item'
import styles from './home.module.css'

export interface ContinueProps {
  readonly items: readonly RecentItem[]
  readonly placeOf: (item: RecentItem) => string | undefined
  readonly onOpen: (item: RecentItem) => void
}

/** The items that the person can go on with. */
export const Continue: FC<ContinueProps> = ({ items, placeOf, onOpen }) => (
  <section className={styles.section}>
    <h2 className={styles.label}>Continue</h2>
    <ul aria-label="Continue" className={styles.list}>
      {items.map((one) => (
        <li key={one.item.id}>
          <Button className={styles.row} onPress={() => onOpen(one)}>
            <span className={styles.name}>{one.item.title}</span>
            <span className={styles.place}>{placeOf(one)}</span>
          </Button>
        </li>
      ))}
    </ul>
  </section>
)
