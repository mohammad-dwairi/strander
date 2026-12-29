import type { Count } from '@ipc/types/count'
import type { DayOfWork } from '@ipc/types/day-of-work'
import { pulseDays, totalOf, weeksOf } from '@records/pulse'
import { shortDayOf } from './day-words'

export interface Week extends Count {
  /** The day that it begins with. */
  readonly name: string
}

/** The tickets that were finished in each of the last 13 weeks. */
export const finishedByWeek = (days: readonly DayOfWork[], today: string): readonly Week[] => {
  const mondays = weeksOf(pulseDays(today)).map(([monday]) => shortDayOf(monday))
  return weeksOf(days).map((week, at) => ({ name: mondays[at], ...totalOf(week.map(({ finished }) => finished)) }))
}
