import type { Count } from '@ipc/types/count'
import type { DayOfWork } from '@ipc/types/day-of-work'
import { pulseDays, totalOf, weeksOf } from '@records/pulse'

export interface Week extends Count {
  /** The Monday that it begins with. */
  readonly day: string
}

/** The tickets that were finished in each of the last 13 weeks. */
export const finishedByWeek = (days: readonly DayOfWork[], today: string): readonly Week[] => {
  const mondays = weeksOf(pulseDays(today)).map(([monday]) => monday)
  return weeksOf(days).map((week, at) => ({ day: mondays[at], ...totalOf(week.map(({ finished }) => finished)) }))
}
