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

const MINUTE = 60_000

/** How long ago something was, where there is room for a few letters alone: "5 min", "2 h" or "6 d". */
export const agoWords = (moment: string, now: Date) => {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(moment)) / MINUTE))
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (minutes < 1) {
    return 'now'
  }
  if (hours < 1) {
    return `${minutes} min`
  }
  if (days < 1) {
    return `${hours} h`
  }
  return days < 365 ? `${days} d` : `${Math.floor(days / 365)} y`
}

/** The day with its year, where there is little room: "12 Jan 2026". */
export const shortDay = (moment: string) => dayInShort.format(new Date(moment))

/** The day with its year, and the time: "12 January 2026, 09:42". */
export const exactMoment = (moment: string) => {
  const then = new Date(moment)
  return `${dayAndMonth.format(then)} ${then.getFullYear()}, ${time.format(then)}`
}

/** When something was, after a comma: "today at 09:42", "yesterday" or "12 January". */
export const nearMoment = (moment: string, now: Date) => {
  const then = new Date(moment)
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (then.toDateString() === yesterday.toDateString()) {
    return 'yesterday'
  }
  const words = momentWords(moment, now)
  return then.toDateString() === now.toDateString() ? `today at ${words}` : words
}

/** The same as `momentWords` inside a sentence: "today at 09:42" or "on 12 January". */
export const sentenceMoment = (moment: string, now: Date) => {
  const isToday = new Date(moment).toDateString() === now.toDateString()
  return `${isToday ? 'today at' : 'on'} ${momentWords(moment, now)}`
}
