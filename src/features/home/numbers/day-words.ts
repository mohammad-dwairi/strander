const [short, month] = [{ day: 'numeric', month: 'short' }, { month: 'short' }].map(
  (parts) => new Intl.DateTimeFormat('en-GB', { ...(parts as object), timeZone: 'UTC' })
)

const middleOf = (day: string) => new Date(`${day}T12:00:00Z`)

/** A day in short, as "9 Nov". */
export const shortDayOf = (day: string) => short.format(middleOf(day))

export const monthOf = (day: string) => month.format(middleOf(day))
