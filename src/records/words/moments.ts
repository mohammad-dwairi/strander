export const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long'
})

export const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })

export const dayAndShortMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short'
})

const dayInShort = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})

const time = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit'
})

/** "Tuesday, 12 January" */
export const dayWords = (day: Date) => `${weekday.format(day)}, ${dayAndMonth.format(day)}`

/** The time for a moment of today, and the day for any other: "09:42" or "12 January", with the year when it is another. */
export const momentWords = (moment: string, now: Date) => {
  const then = new Date(moment)
  if (then.toDateString() === now.toDateString()) {
    return time.format(then)
  }
  const day = dayAndMonth.format(then)
  return then.getFullYear() === now.getFullYear() ? day : `${day} ${then.getFullYear()}`
}

/** The day with its year, where there is little room: "12 Jan 2026". */
export const shortDay = (moment: string) => dayInShort.format(new Date(moment))

/** The day with its year, and the time: "12 January 2026, 09:42". */
export const exactMoment = (moment: string) => {
  const then = new Date(moment)
  return `${dayAndMonth.format(then)} ${then.getFullYear()}, ${time.format(then)}`
}

/** The same as `momentWords` inside a sentence: "today at 09:42" or "on 12 January". */
export const sentenceMoment = (moment: string, now: Date) => {
  const isToday = new Date(moment).toDateString() === now.toDateString()
  return `${isToday ? 'today at' : 'on'} ${momentWords(moment, now)}`
}
