import type { FC } from 'react'

import type { TicketSummary } from '@ipc/types/ticket-summary'
import { dayName } from '@records/reminder'
import type { Work } from '@records/tracker'
import styles from './ticket-card.module.css'

interface FactsProps {
  readonly work: Work
  readonly ticket: TicketSummary
  readonly today: string
}

/** The day that it is due, which is told apart once it is late. */
export const Due: FC<FactsProps> = ({ work, ticket, today }) => {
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
      {dayName(due, today)}
    </span>
  )
}
