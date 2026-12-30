const [short, long, withWeekday, month] = [
  { day: 'numeric', month: 'short' },
  { day: 'numeric', month: 'long' },
  { weekday: 'short', day: 'numeric', month: 'long' },
  { month: 'short' }
].map((parts) => new Intl.DateTimeFormat('en-GB', { ...(parts as object), timeZone: 'UTC' }))

const middleOf = (day: string) => new Date(`${day}T12:00:00Z`)

/** A day in short, as "9 Nov". */
export const shortDayOf = (day: string) => short.format(middleOf(day))

/** "9 November" */
export const longDayOf = (day: string) => long.format(middleOf(day))

/** "Mon 9 November" */
export const weekdayOf = (day: string) => withWeekday.format(middleOf(day)).replace(',', '')

export const monthOf = (day: string) => month.format(middleOf(day))
