import type { ReminderDetails } from '@ipc/types/reminder-details'
import { clockOf, dayOf } from '../days'
import { useReminders } from './use-reminders'

/** Whether the time of a reminder has come. One without a time is for its whole day. */
const isDue = ({ day, time }: ReminderDetails, now: Date) => {
  const today = dayOf(now)
  return day < today || (day === today && (!time || time <= clockOf(now)))
}

/** Whether there is a reminder that waits for the person, late or for now. Nothing is asked without an id. */
export const useIsReminderDue = (personalId: string | undefined, now: Date) =>
  (useReminders(personalId).data ?? []).some(({ doneAt, details }) => !doneAt && isDue(details, now))
