import type { SprintDays } from '@ipc/types/sprint-days'
import type { SprintResult } from '@ipc/types/sprint-result'
import type { TicketKind } from '@ipc/types/ticket-kind'
import { dayName } from '@records/reminder'
import { count, type LaneKind } from './work'

export const ticketWords: Record<TicketKind, string> = {
  story: 'Story',
  task: 'Task',
  bug: 'Bug',
  epic: 'Epic',
  subtask: 'Subtask'
}

/** What each is for, when a new one is asked for. */
export const kindMeans: Record<TicketKind, string> = {
  story: 'A story is something that a person can do once it is finished.',
  task: 'A task is work that has to be done, and that nobody sees from outside.',
  bug: 'A bug is something that does not work as it should.',
  epic: 'An epic holds other items, and is done when they are.',
  subtask: 'A subtask is a step of another item.'
}

/** The kinds that one of them can become another of. */
export const workKinds = ['story', 'task', 'bug'] as const

export const laneWords: Record<LaneKind, string> = {
  none: 'None',
  epic: 'Epic',
  priority: 'Priority',
  label: 'Label'
}

/** The numbers that points are usually chosen from. */
export const usualPoints: readonly number[] = [1, 2, 3, 5, 8, 13]

export const daysWords = ({ first, last }: SprintDays, today: string) =>
  `${dayName(first, today)} to ${dayName(last, today)}`

const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** How much of a sprint is left: "7 days left", "Ends today" or "2 days late". */
export const leftWords = ({ last }: SprintDays, today: string) => {
  const left = Math.round((midnight(last) - midnight(today)) / 864e5)
  if (left === 0) {
    return 'Ends today'
  }
  return left > 0 ? `${count(left, 'day')} left` : `${count(-left, 'day')} late`
}

export const resultWords = (result: SprintResult) =>
  `${result.ticketsDone} of ${count(result.tickets)} done, ${result.pointsDone} of ${count(result.points, 'point')}`
