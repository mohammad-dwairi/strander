import type { FC } from 'react'

import type { TicketSummary } from '@ipc/types/ticket-summary'
import { dayName, shortDayName } from '@records/reminder'
import type { Work } from '@records/tracker'
import styles from './ticket-card.module.css'

interface DueProps {
  readonly work: Work
  readonly ticket: TicketSummary
  readonly today: string
}

/** The day that it is due, which is told apart once it is late. */
export const Due: FC<DueProps> = ({ work, ticket, today }) => {
  const { due } = ticket
  if (!due) {
    return null
  }
  const isLate = due < today && !work.isDone(ticket)
  return (
    <span
      className={styles.due}
      data-late={isLate || undefined}
      aria-label={`${isLate ? 'Late, due' : 'Due'} ${dayName(due, today)}`}
    >
      {shortDayName(due, today)}
    </span>
  )
}
