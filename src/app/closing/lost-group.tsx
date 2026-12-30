import type { FC, ReactNode } from 'react'

import styles from './closing-window.module.css'
import type { LostThing } from './lost'

interface LostGroupProps {
  readonly icon: ReactNode
  readonly title: string
  /** Whether they are lost for good. */
  readonly isDanger?: boolean
  readonly things: readonly LostThing[]
  /** Whether a kind of the question is in a list, which needs no line above it. */
  readonly isList: boolean
  /** Whether several are, so that each shows less at once and the buttons stay in sight. */
  readonly isShort: boolean
  /** From this many on they are in a list. */
  readonly listFrom: number
}

/** The things of one kind that end with the window. A long list scrolls, and says how many they are. */
export const LostGroup: FC<LostGroupProps> = ({ icon, title, isDanger, things, isList, isShort, listFrom }) => {
  if (things.length === 0) {
    return null
  }
  const isLong = things.length >= listFrom
  return (
    <section className={styles.group} data-lined={!isList || undefined} data-danger={isDanger}>
      {icon}
      <h3 className={styles.title}>
        {title}
        {isLong && ' '}
        {isLong && <span className={styles.count}>{things.length}</span>}
      </h3>
      <ul
        aria-label={title}
        className={isLong ? styles.list : styles.line}
        data-short={isShort || undefined}
        // What scrolls can be reached with the keys.
        tabIndex={isLong ? 0 : undefined}
      >
        {things.map(({ id, icon, name, place }) => (
          <li key={id} className={styles.thing}>
            {icon}
            <span className={styles.name}>{name}</span>
            {place && <span className={styles.place}>{place}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
