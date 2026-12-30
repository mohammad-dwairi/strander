import type { FC } from 'react'
import { ListBox, ListBoxItem } from 'react-aria-components'

import { PointedWords } from '@components/controls'
import type { DayOfWork } from '@ipc/types/day-of-work'
import { pulseDays, stepOf, weeksOf } from '@records/pulse'
import { changesWords } from './changes-words'
import { monthOf, weekdayOf } from './day-words'
import styles from './numbers.module.css'

export interface DayTilesProps {
  readonly days: readonly DayOfWork[]
  readonly today: string
  /** The day whose activity is on screen. */
  readonly chosen?: string
  /** Shows what was done on a day, or on all of them without one. */
  readonly onChoose: (day?: string) => void
  /** Whether the names of the days and the months stand beside them. */
  readonly isNamed: boolean
}

const weekdays = ['Mon', '', 'Wed', '', 'Fri', '', '']

/** A tile for each day of the last 13 weeks, the stronger the more was done. One that is pressed shows what that was. */
export const DayTiles: FC<DayTilesProps> = ({ days, today, chosen, onChoose, isNamed }) => {
  const names = pulseDays(today)
  const all = days.map(({ changes }, at) => ({ day: names[at], changes, amount: changes.person + changes.apps }))
  const most = Math.max(0, ...all.map(({ amount }) => amount))
  const weeks = weeksOf(all)
  return (
    <PointedWords className={styles.tiles}>
      {isNamed && (
        <div aria-hidden className={styles.weekdays}>
          {weekdays.map((name, at) => (
            <span key={at}>{name}</span>
          ))}
        </div>
      )}
      <div className={styles.weeks}>
        {isNamed && (
          <div aria-hidden className={styles.months}>
            {weeks.map(([{ day }], at) => (
              <span key={day}>
                {(at === 0
                  ? monthOf(weeks[1][0].day) === monthOf(day)
                  : monthOf(weeks[at - 1][0].day) !== monthOf(day)) && monthOf(day)}
              </span>
            ))}
          </div>
        )}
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
            const words = `${weekdayOf(day)}: ${changesWords(changes)}`
            return (
              <ListBoxItem
                key={day}
                id={day}
                textValue={words}
                aria-label={words}
                isDisabled={amount === 0}
                className={styles.tile}
              >
                <i data-says={words} data-step={stepOf(amount, most)} />
              </ListBoxItem>
            )
          })}
        </ListBox>
      </div>
    </PointedWords>
  )
}
