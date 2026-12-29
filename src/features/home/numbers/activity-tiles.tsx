import type { FC } from 'react'

import type { DayOfWork } from '@ipc/types/day-of-work'
import { pulseDays, stepOf, totalOf, weeksOf } from '@records/pulse'
import { count } from '@records/tracker'
import { monthOf, shortDayOf } from './day-words'
import styles from './numbers.module.css'

export interface DaysProps {
  readonly days: readonly DayOfWork[]
  readonly today: string
}

const weekdays = ['Mon', '', 'Wed', '', 'Fri', '', '']

const steps = [0, 1, 2, 3, 4]

const said = ({ person, apps }: DayOfWork['changes']) =>
  `${count(person + apps, 'change')}${apps > 0 ? `, ${apps} by AI apps` : ''}`

/** A tile for each day of the last 13 weeks, the stronger the more was done. Without any there is nothing. */
export const ActivityTiles: FC<DaysProps> = ({ days, today }) => {
  const names = pulseDays(today)
  const all = days.map(({ changes }, at) => ({ day: names[at], changes, amount: changes.person + changes.apps }))
  const most = Math.max(0, ...all.map(({ amount }) => amount))
  if (most <= 0) {
    return null
  }
  const weeks = weeksOf(all)
  return (
    <section aria-label="Activity" className={styles.part}>
      <h2 className={styles.title}>Activity</h2>
      <div className={styles.card}>
        <p className={styles.about}>{said(totalOf(days.map(({ changes }) => changes)))} in 13 weeks</p>
        <div aria-hidden className={styles.tiles}>
          <span />
          {weeks.map(([{ day }], at) => (
            <span key={day} className={styles.month}>
              {(at === 0
                ? monthOf(weeks[1][0].day) === monthOf(day)
                : monthOf(weeks[at - 1][0].day) !== monthOf(day)) && monthOf(day)}
            </span>
          ))}
          <div className={styles.weekdays}>
            {weekdays.map((name, at) => (
              <span key={at}>{name}</span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0].day} className={styles.week}>
              {week.map(({ day, changes, amount }) => (
                <i key={day} data-step={stepOf(amount, most)} title={`${shortDayOf(day)}: ${said(changes)}`} />
              ))}
            </div>
          ))}
        </div>
        <p aria-hidden className={styles.key}>
          Less
          {steps.map((step) => (
            <i key={step} data-step={step} />
          ))}
          More
        </p>
      </div>
    </section>
  )
}
