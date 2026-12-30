import { type CalendarDate, parseDate } from '@internationalized/date'
import type { FC } from 'react'
import { Calendar, CalendarCell, CalendarGrid, Heading } from 'react-aria-components'

import { IconButton } from '../button'
import styles from './day-menu.module.css'

export interface DayCalendarProps {
  /** The first day that can be chosen, and the one that is, such as "2027-01-11". */
  readonly first: string
  readonly chosen?: string
  readonly onChoose: (day: string) => void
}

/** Any day of a month, and of those after it. */
export const DayCalendar: FC<DayCalendarProps> = ({ first, chosen, onChoose }) => {
  const from = parseDate(first)
  const value = chosen && chosen >= first ? parseDate(chosen) : null
  return (
    <Calendar<CalendarDate>
      aria-label="Another day"
      autoFocus
      minValue={from}
      defaultValue={value}
      defaultFocusedValue={value ?? from}
      onChange={(day) => onChoose(day.toString())}
      className={styles.calendar}
    >
      <header className={styles.month}>
        <Heading className={styles.name} />
        <IconButton slot="previous" icon="chevron-left" label="Previous" />
        <IconButton slot="next" icon="chevron-right" label="Next" />
      </header>
      <CalendarGrid className={styles.grid}>
        {(date) => <CalendarCell date={date} className={styles.day} />}
      </CalendarGrid>
    </Calendar>
  )
}
