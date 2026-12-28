import type { FC } from 'react'

import type { Work } from '@records/tracker'
import styles from '../live.module.css'
import { epicsOf, noneOf } from './tracker-parts'

/** How many epics a document shows. All of them are in the tracker. */
const MOST_EPICS = 12

interface EpicsProps {
  readonly work: Work
}

export const Epics: FC<EpicsProps> = ({ work }) => {
  const epics = epicsOf(work)
  const more = epics.length - MOST_EPICS
  const rest = epics.length === 0 ? noneOf('progress') : `${more} more`
  return (
    <>
      <ul className={styles.epics}>
        {epics.slice(0, MOST_EPICS).map(({ id, key, name, done, count }) => (
          <li key={id}>
            <span className={styles.key}>{key}</span>
            <span className={styles.title}>{name}</span>
            <span className={styles.progress}>
              <span style={{ width: `${(100 * done) / count}%` }} />
            </span>
            <span className={styles.count}>
              {done} of {count}
            </span>
          </li>
        ))}
      </ul>
      {(more > 0 || epics.length === 0) && <p className={styles.rest}>{rest}</p>}
    </>
  )
}
