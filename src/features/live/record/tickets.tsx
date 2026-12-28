import type { FC } from 'react'

import { StateWord, type Work } from '@records/tracker'
import styles from '../live.module.css'
import { type partsOfTracker, restWords, type TrackerView } from './tracker-parts'

interface TicketsProps {
  readonly work: Work
  readonly parts: ReturnType<typeof partsOfTracker>
  readonly view?: TrackerView
}

export const Tickets: FC<TicketsProps> = ({ work, parts, view }) => {
  const { shown, done, count } = parts
  const rest = restWords(parts, view)
  return (
    <>
      {count > 0 && !view && (
        <div role="img" aria-label={`${done} of ${count} are done`} className={styles.progress}>
          <span style={{ width: `${(100 * done) / count}%` }} />
        </div>
      )}
      {shown.length > 0 && (
        <ul className={styles.tickets}>
          {shown.map((ticket) => (
            <li key={ticket.id}>
              <span className={styles.key}>{work.keyOf(ticket)}</span>
              <span className={styles.title}>{ticket.title}</span>
              <StateWord {...work.columnOf(ticket)} />
            </li>
          ))}
        </ul>
      )}
      {rest && <p className={styles.rest}>{rest}</p>}
    </>
  )
}
