import type { Count } from '@ipc/types/count'
import { dayAfter } from '@records/reminder'

const WEEKS = 13

const [year, month, date] = [0, 5, 8]

/** The first moment of a day where the person is. */
const startOf = (day: string) =>
  new Date(Number(day.slice(year, 4)), Number(day.slice(month, 7)) - 1, Number(day.slice(date)))

/** The days of the last 13 weeks, from a Monday on until today. */
export const pulseDays = (today: string): readonly string[] => {
  const sinceMonday = (startOf(today).getDay() + 6) % 7
  const count = (WEEKS - 1) * 7 + sinceMonday + 1
  return Array.from({ length: count }, (_, at) => dayAfter(today, at + 1 - count))
}

/** When each of them began, for the core, which knows no clock but its own. */
export const momentsOf = (days: readonly string[]) => days.map((day) => startOf(day).toISOString())

/** What belongs to each day, in weeks from Monday on. The last one is as long as it is by today. */
export const weeksOf = <T>(days: readonly T[]): readonly (readonly T[])[] =>
  Array.from({ length: Math.ceil(days.length / 7) }, (_, week) => days.slice(week * 7, week * 7 + 7))

export const totalOf = (counts: readonly Count[]): Count => ({
  person: counts.reduce((sum, { person }) => sum + person, 0),
  apps: counts.reduce((sum, { apps }) => sum + apps, 0)
})

/** The steps of a tile, beside the one that says nothing was done. */
const STEPS = 4

/** How much a day had, from 0 to 4, beside the one that had most. A few changes alone never make the strongest. */
export const stepOf = (amount: number, most: number) => Math.ceil((STEPS * amount) / Math.max(most, 2 * STEPS))
