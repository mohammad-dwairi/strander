import type { FC } from 'react'

import { Hint } from '@components/controls'
import { useTicketNote } from '@features/agents'
import { EpicDot, KindMark, PriorityMark, StateMark } from '@records/tracker'
import { AppOfTicket } from './app-of-ticket'
import { Due } from './due'
import { pointsOn, type TicketViewProps } from './ticket-card'
import styles from './ticket-card.module.css'

/** A ticket as a row of the backlog or of a list. */
export const TicketRow: FC<TicketViewProps> = ({ work, ticket, today, isOpen, handlers }) => {
  const epic = work.epicOf(ticket)
  const column = work.columnOf(ticket)
  const isDone = work.isDone(ticket)
  const note = useTicketNote(ticket.id, isDone)
  return (
    <button
      type="button"
      {...handlers}
      className={styles.row}
      data-open={isOpen || undefined}
      data-done={isDone || undefined}
    >
      <Hint text={column.name} saysMore className={styles.stateOfRow}>
        <span role="img" aria-label={column.name}>
          <StateMark meaning={column.meaning} isFurther={work.isFurther(column)} />
        </span>
      </Hint>
      <KindMark kind={ticket.kind} />
      <span className={styles.key}>{work.keyOf(ticket)}</span>
      <Hint text={ticket.title} className={styles.name}>
        {ticket.title}
      </Hint>
      {note && <AppOfTicket note={note} />}
      <Due work={work} ticket={ticket} today={today} />
      {/* The place of the epic stays, so that what is beside it stands in one line over all rows. */}
      <span className={styles.wide}>
        {epic && (
          <>
            <EpicDot colour={epic.colour} />
            <Hint text={epic.title} className={styles.cut}>
              {epic.title}
            </Hint>
          </>
        )}
      </span>
      <PriorityMark priority={ticket.priority} />
      {work.tracker.details.usesSprints && <span className={styles.pointsOfRow}>{pointsOn(work, ticket)}</span>}
    </button>
  )
}
