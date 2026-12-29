import type { RunningSprint } from '@ipc/types/running-sprint'
import { dayAfter, dayOf } from '@records/reminder'

interface Left {
  readonly day: string
  /** The tickets that were left at its end, or nothing for a day that is not there yet. */
  readonly left?: number
  /** How many there would be if as many were finished on each day. */
  readonly steady: number
}

/** More days than a sprint has, so that a mistyped year draws no endless line. */
const MOST_DAYS = 92

/** What was left of a sprint on each of its days. One whose end is not known counts as done from the start. */
export const leftIn = ({ days, tickets, finished }: RunningSprint, today: string): readonly Left[] => {
  const all: string[] = []
  for (let day = days.first; day <= days.last && all.length < MOST_DAYS; day = dayAfter(day, 1)) {
    all.push(day)
  }
  const ends = finished.map(({ at }) => (at ? dayOf(new Date(at)) : ''))
  return all.map((day, at) => ({
    day,
    left: day > today ? undefined : tickets - ends.filter((end) => end <= day).length,
    steady: Math.round(10 * tickets * (1 - (at + 1) / all.length)) / 10
  }))
}
