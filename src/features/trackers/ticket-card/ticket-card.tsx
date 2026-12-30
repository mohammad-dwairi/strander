import type { FC } from 'react'

import { Hint, Icon } from '@components/controls'
import { useTicketNote } from '@features/agents'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { LinkedPulls } from '@records/pull-request'
import { EpicDot, KindMark, Points, PriorityMark, type Work } from '@records/tracker'
import type { TicketHandlers } from '../drag'
import { AppOfTicket } from './app-of-ticket'
import { Due } from './due'
import { Labels } from './labels'
import { PullOfCard, pullOnCard } from './pull-of-card'
import styles from './ticket-card.module.css'

export interface TicketViewProps {
  readonly work: Work
  readonly ticket: TicketSummary
  readonly today: string
  /** Whether it is the one that is open beside the view. */
  readonly isOpen: boolean
  /** Nothing for one that is only drawn, under the pointer. */
  readonly handlers?: TicketHandlers
}

/** Whose points count: they are there in a tracker with sprints alone. */
export const pointsOn = ({ tracker }: Work, { points }: TicketSummary) =>
  tracker.details.usesSprints && points !== null && <Points points={points} />

/** A ticket on the board. Every card is as large and has the same four lines, whatever it holds. */
export const TicketCard: FC<
  TicketViewProps & {
    /** Whether it names its epic, which the lanes can do already. */
    readonly showsEpic: boolean
    readonly pulls: LinkedPulls
  }
> = ({ work, ticket, today, isOpen, handlers, pulls, showsEpic }) => {
  const { due, labels, pullRequests } = ticket
  const epic = showsEpic ? work.epicOf(ticket) : undefined
  const parts = work.partsOf(ticket)
  const isDone = work.isDone(ticket)
  const note = useTicketNote(ticket.id, isDone)
  return (
    <div
      className={styles.card}
      data-agent={note !== undefined || undefined}
      data-open={isOpen || undefined}
      data-done={isDone || undefined}
    >
      <button type="button" {...handlers} className={styles.about}>
        <span className={styles.line}>
          <KindMark kind={ticket.kind} />
          <span>{work.keyOf(ticket)}</span>
          {note && <AppOfTicket note={note} />}
          <span className={styles.end}>
            <PriorityMark priority={ticket.priority} />
            {pointsOn(work, ticket)}
          </span>
        </span>
        <span className={styles.titleRoom}>
          <Hint text={ticket.title} className={styles.title}>
            {ticket.title}
          </Hint>
        </span>
        <span className={styles.line}>
          {epic && (
            <span className={styles.epic}>
              <EpicDot colour={epic.colour} />
              <Hint text={epic.title} className={styles.cut}>
                {epic.title}
              </Hint>
            </span>
          )}
          {/* The pull request is a button of its own, over the room that is kept for it here. */}
          {pullRequests.length > 0 && <span className={styles.pullRoom} data-words={pullOnCard(pullRequests)} />}
        </span>
        <span className={styles.line}>
          <Due work={work} ticket={ticket} today={today} />
          {parts.length > 0 && (
            <span
              className={styles.parts}
              aria-label={`${parts.filter(work.isDone).length} of ${parts.length} subtasks done`}
            >
              <Icon name="subtask" />
              {parts.filter(work.isDone).length}/{parts.length}
            </span>
          )}
          <Labels labels={labels} most={due || parts.length > 0 ? 1 : 2} />
        </span>
      </button>
      {pullRequests.length > 0 && <PullOfCard links={pullRequests} pulls={pulls} />}
    </div>
  )
}
