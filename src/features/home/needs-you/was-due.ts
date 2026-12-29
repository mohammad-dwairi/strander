import { dayName } from '@records/reminder'

/** When a ticket that is late was due: "yesterday" or "on Friday". */
export const wasDue = (day: string, today: string) => {
  const name = dayName(day, today)
  return name === 'Yesterday' ? 'yesterday' : `on ${name}`
}
