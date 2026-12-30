import type { FC } from 'react'

import { TrackerIcon } from '@records/tracker'
import styles from './board-picture.module.css'

interface Column {
  readonly name: string
  readonly items: readonly number[]
  readonly isOfSprints?: boolean
}

/** The columns that a new tracker has, with the numbers of a few items. */
const columns: readonly Column[] = [
  { name: 'To do', items: [3, 4] },
  { name: 'Doing', items: [2] },
  { name: 'In review', items: [], isOfSprints: true },
  { name: 'Done', items: [1] }
]

export interface BoardPictureProps {
  readonly name: string
  /** What the names of its items begin with. */
  readonly ticketKey: string
  readonly hasSprints: boolean
}

/** The board of a new tracker, with its name and its key as they are typed. */
export const BoardPicture: FC<BoardPictureProps> = ({ name, ticketKey, hasSprints }) => (
  <div className={styles.board}>
    <div className={styles.head}>
      <TrackerIcon />
      <span className={styles.name}>{name || 'Your tracker'}</span>
      {hasSprints && (
        <>
          <span>Sprint 1</span>
          <span className={styles.progress} />
        </>
      )}
    </div>
    <div className={styles.columns}>
      {columns
        .filter(({ isOfSprints }) => hasSprints || !isOfSprints)
        .map(({ name, items }) => (
          <div key={name} className={styles.column}>
            <span>{name}</span>
            {items.map((item) => (
              <span key={item} className={styles.card}>
                {ticketKey || 'KEY'}-{item}
              </span>
            ))}
          </div>
        ))}
    </div>
  </div>
)
