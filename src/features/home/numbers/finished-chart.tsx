import type { FC } from 'react'

import { pulseDays, totalOf, weeksOf } from '@records/pulse'
import { count } from '@records/tracker'
import type { DaysProps } from './activity-tiles'
import { shortDayOf } from './day-words'
import styles from './numbers.module.css'

/** The weeks that it goes back. */
const WEEKS = 8

/** How many tickets were finished in each week, by the person and by AI apps. Without any there is nothing. */
export const FinishedChart: FC<DaysProps> = ({ days, today }) => {
  const names = weeksOf(pulseDays(today)).map(([monday]) => shortDayOf(monday))
  const weeks = weeksOf(days)
    .map((week, at) => ({ name: names[at], ...totalOf(week.map(({ finished }) => finished)) }))
    .slice(-WEEKS)
  const most = Math.max(1, ...weeks.map(({ person, apps }) => person + apps))
  const { person, apps } = totalOf(weeks)
  if (person + apps === 0) {
    return null
  }
  return (
    <section aria-label="Tickets finished" className={styles.part}>
      <h2 className={styles.title}>Tickets finished</h2>
      <div className={styles.card}>
        <div className={styles.about}>
          Per week
          <span className={styles.legend}>
            <i data-of="person" /> You
            <i data-of="apps" /> AI apps
          </span>
        </div>
        <div
          role="img"
          aria-label={`${count(person + apps, 'ticket')} finished in eight weeks, ${person} by you and ${apps} by AI apps`}
          className={styles.columns}
        >
          {weeks.map((week, at) => (
            <div
              key={week.name}
              title={`Week of ${week.name}: ${week.person} by you, ${week.apps} by AI apps`}
              className={styles.column}
            >
              <b>{week.person + week.apps || ''}</b>
              {week.apps > 0 && <i data-of="apps" style={{ flexGrow: week.apps / most }} />}
              {week.person > 0 && <i data-of="person" style={{ flexGrow: week.person / most }} />}
              <span>{(WEEKS - 1 - at) % 2 === 0 && week.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
