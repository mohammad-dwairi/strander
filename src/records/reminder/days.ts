import { dayAndMonth, dayAndShortMonth, weekday } from '@records/words'

const MIDDAY = 12

/** The day of a moment where the person is, such as "2027-01-11", which is how a reminder has it. */
export const dayOf = (moment: Date) =>
  [
    String(moment.getFullYear()).padStart(4, '0'),
    String(moment.getMonth() + 1).padStart(2, '0'),
    String(moment.getDate()).padStart(2, '0')
  ].join('-')

/** The time of a moment where the person is, such as "09:30", which is how a reminder has it. */
export const clockOf = (moment: Date) =>
  [moment.getHours(), moment.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':')

/** The middle of a day, so that no change of the clocks moves it to another. */
export const middleOf = (day: string) => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date, MIDDAY)
}

/** The first moment of a day where the person is. */
export const startOf = (day: string) => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

/** The day that is `count` days after another one. */
export const dayAfter = (day: string, count: number) => {
  const moment = middleOf(day)
  moment.setDate(moment.getDate() + count)
  return dayOf(moment)
}

/** How many days it is from one day to another, below zero when that is before it. */
export const daysBetween = (from: string, to: string) =>
  Math.round((middleOf(to).getTime() - middleOf(from).getTime()) / 864e5)

/** "Today", "Friday" within a week of today, and else "12 January", with the year when it is another. */
export const dayName = (day: string, today: string) => {
  const far = daysBetween(today, day)
  if (far === 0) {
    return 'Today'
  }
  if (far === 1) {
    return 'Tomorrow'
  }
  if (far === -1) {
    return 'Yesterday'
  }
  const moment = middleOf(day)
  if (Math.abs(far) < 7) {
    return weekday.format(moment)
  }
  const words = dayAndMonth.format(moment)
  return day.slice(0, 4) === today.slice(0, 4) ? words : `${words} ${moment.getFullYear()}`
}

/** Half a year, in days. Nearer than that, a day needs no year to be told from the same one of another. */
const NEAR = 183

/** The same where there is little room: "Friday" within a week of today, and else "12 Jan", with the year when it is far. */
export const shortDayName = (day: string, today: string) => {
  const far = Math.abs(daysBetween(today, day))
  if (far < 7) {
    return dayName(day, today)
  }
  const moment = middleOf(day)
  const words = dayAndShortMonth.format(moment)
  return far < NEAR ? words : `${words} ${moment.getFullYear()}`
}

const near = /^(Today|Tomorrow|Yesterday)\b/

/** The name of a day in the middle of a sentence: "today", and else as it is. The time can stand after it. */
export const innerDay = (name: string) => name.replace(near, (word) => word.toLowerCase())

/** When something is or was, in the middle of a sentence: "yesterday" or "on Friday". */
export const onDay = (day: string, today: string) => {
  const name = dayName(day, today)
  return near.test(name) ? innerDay(name) : `on ${name}`
}

/** The day with its time, when it has one: "Today, 09:30". */
export const dueName = ({ day, time }: { readonly day: string; readonly time?: string | null }, today: string) =>
  [dayName(day, today), ...(time ? [time] : [])].join(', ')

/** The days that a reminder is mostly for: today, tomorrow, and the next Monday when it is neither. */
export const nearDays = (today: string) => {
  const untilMonday = (8 - middleOf(today).getDay()) % 7 || 7
  const monday = dayAfter(today, untilMonday)
  return [
    { day: today, name: 'Today' },
    { day: dayAfter(today, 1), name: 'Tomorrow' },
    ...(untilMonday > 1 ? [{ day: monday, name: untilMonday === 7 ? 'Next Monday' : 'Monday' }] : [])
  ].map((near) => ({ ...near, date: dayAndMonth.format(middleOf(near.day)) }))
}
