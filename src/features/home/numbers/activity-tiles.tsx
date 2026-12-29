import type { FC } from 'react'
import { ListBox, ListBoxItem } from 'react-aria-components'

import type { DayOfWork } from '@ipc/types/day-of-work'
import { pulseDays, stepOf, totalOf, weeksOf } from '@records/pulse'
import { count } from '@records/tracker'
import { monthOf, shortDayOf } from './day-words'
import styles from './numbers.module.css'

export interface DaysProps {
  readonly days: readonly DayOfWork[]
  readonly today: string
}

interface ActivityTilesProps extends DaysProps {
  /** The day whose activity is on screen. */
  readonly chosen?: string
  /** Shows what was done on a day, or on all of them without one. */
  readonly onChoose: (day?: string) => void
}

const weekdays = ['Mon', '', 'Wed', '', 'Fri', '', '']

const steps = [0, 1, 2, 3, 4]

const said = ({ person, apps }: DayOfWork['changes']) =>
  `${count(person + apps, 'change')}${apps > 0 ? `, ${apps} by AI apps` : ''}`

/** A tile for each day of the last 13 weeks, the stronger the more was done. One that is pressed shows what that was. Without any there is nothing. */
export const ActivityTiles: FC<ActivityTilesProps> = ({ days, today, chosen, onChoose }) => {
  const names = pulseDays(today)
  const all = days.map(({ changes }, at) => ({ day: names[at], changes, amount: changes.person + changes.apps }))
  const most = Math.max(0, ...all.map(({ amount }) => amount))
  if (most <= 0) {
    return null
  }
  const weeks = weeksOf(all)
  return (
    <section aria-label="Activity by day" className={styles.part}>
      <h2 className={styles.title}>Activity</h2>
      <div className={styles.card}>
        <p className={styles.about}>{said(totalOf(days.map(({ changes }) => changes)))} in 13 weeks</p>
        <div className={styles.tiles}>
          <div aria-hidden className={styles.weekdays}>
            {weekdays.map((name, at) => (
              <span key={at}>{name}</span>
            ))}
          </div>
          <div className={styles.weeks}>
            <div aria-hidden className={styles.months}>
              {weeks.map(([{ day }], at) => (
                <span key={day}>
                  {(at === 0
                    ? monthOf(weeks[1][0].day) === monthOf(day)
                    : monthOf(weeks[at - 1][0].day) !== monthOf(day)) && monthOf(day)}
                </span>
              ))}
            </div>
            <ListBox
              aria-label="Days"
              // From Monday down to Sunday, and then the next week beside it.
              layout="grid"
              orientation="horizontal"
              selectionMode="single"
              selectedKeys={chosen ? [chosen] : []}
              onSelectionChange={(keys) => onChoose([...keys].map(String).at(0))}
              className={styles.days}
            >
              {all.map(({ day, changes, amount }) => {
                const words = `${shortDayOf(day)}: ${said(changes)}`
                return (
                  <ListBoxItem
                    key={day}
                    id={day}
                    textValue={words}
                    aria-label={words}
                    isDisabled={amount === 0}
                    className={styles.tile}
                  >
                    <i title={words} data-step={stepOf(amount, most)} />
                  </ListBoxItem>
                )
              })}
            </ListBox>
          </div>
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
