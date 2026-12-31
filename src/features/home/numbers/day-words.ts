import { middleOf } from '@records/reminder'
import { dayAndMonth, dayAndShortMonth } from '@records/words'

const shortWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })

const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short' })

/** A day in short, as "9 Nov". */
export const shortDayOf = (day: string) => dayAndShortMonth.format(middleOf(day))

/** "9 November" */
export const longDayOf = (day: string) => dayAndMonth.format(middleOf(day))

/** "Mon 9 November" */
export const weekdayOf = (day: string) => `${shortWeekday.format(middleOf(day))} ${longDayOf(day)}`

export const monthOf = (day: string) => shortMonth.format(middleOf(day))
