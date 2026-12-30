import type { FC } from 'react'

import { Hint } from '@components/controls'
import { EpicDot, KindMark, PriorityMark, StateWord } from '@records/tracker'
import { Due } from './due'
import { pointsOn, type TicketViewProps } from './ticket-card'
import styles from './ticket-card.module.css'

/** A ticket as a row of the backlog or of a list. */
export const TicketRow: FC<TicketViewProps> = ({ work, ticket, today, isOpen, handlers }) => {
  const epic = work.epicOf(ticket)
  const column = work.columnOf(ticket)
  return (
    <button type="button" {...handlers} className={styles.row} data-open={isOpen || undefined}>
      <KindMark kind={ticket.kind} />
      <span className={styles.key}>{work.keyOf(ticket)}</span>
      <Hint text={ticket.title} className={styles.name}>
        {ticket.title}
      </Hint>
      {ticket.priority === 'urgent' && <span className={styles.urgent}>Urgent</span>}
      <Due work={work} ticket={ticket} today={today} />
      {epic && (
        <span className={`${styles.epic} ${styles.wide}`}>
          <EpicDot colour={epic.colour} />
          <span className={styles.cut}>{epic.title}</span>
        </span>
      )}
      <span className={styles.stateOfRow}>
        <StateWord name={column.name} meaning={column.meaning} />
      </span>
      <PriorityMark priority={ticket.priority} />
      {work.tracker.details.usesSprints && <span className={styles.pointsOfRow}>{pointsOn(work, ticket)}</span>}
    </button>
  )
}
