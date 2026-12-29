import type { NotificationsState } from '@ipc/types/notifications-state'

/** The time at which a reminder without one notifies, as the core has it. */
const USUAL = '09:00'

/** Why no reminder notifies, or nothing when they do. */
export const silenceWords = (state?: NotificationsState) => {
  if (!state || state.standing === 'unavailable') {
    return undefined
  }
  if (!state.choices.reminders) {
    return 'Notifications of reminders are off. You can turn them on in the menu of the gear.'
  }
  return state.standing === 'refused'
    ? 'macOS does not let Strander notify you. You can allow it in System Settings, under Notifications.'
    : undefined
}

/** What a new reminder does at its time, for a day and a time such as "2027-01-11" and "09:30". */
export const whenWords = (
  { day, time }: { readonly day: string; readonly time?: string | null },
  { today, clock }: { readonly today: string; readonly clock: string }
) => {
  if (day <= today && (time ?? USUAL) <= clock) {
    return time
      ? 'This time is over, so nothing will notify you.'
      : 'It is past 9:00, so nothing will notify you today without a time.'
  }
  return time ? 'You will be notified then.' : 'Without a time you will be notified at 9:00.'
}
