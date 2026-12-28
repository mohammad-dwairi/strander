import { Icon } from "../../../components/controls";
import type { TicketSummary } from "../../../ipc/types/ticket-summary";
import type { LinkedPulls } from "../../../records/pull-request";
import {
  EpicDot,
  KindMark,
  Points,
  PriorityMark,
  type Work,
} from "../../../records/tracker";
import { useTicketNote } from "../../agents";
import type { TicketHandlers } from "../drag";
import { Due } from "./due";
import { PullOfCard } from "./pull-of-card";
import styles from "./ticket-card.module.css";

export interface TicketViewProps {
  readonly work: Work;
  readonly ticket: TicketSummary;
  readonly today: string;
  /** Whether it is the one that is open beside the view. */
  readonly isOpen: boolean;
  readonly handlers: TicketHandlers;
}

/** Whose points count: they are there in a tracker with sprints alone. */
export const pointsOn = ({ tracker }: Work, { points }: TicketSummary) =>
  tracker.details.usesSprints && points !== null && <Points points={points} />;

/** A ticket on the board. */
export function TicketCard({
  work,
  ticket,
  today,
  isOpen,
  handlers,
  pulls,
  showsEpic,
}: TicketViewProps & {
  /** Whether it names its epic, which the lanes can do already. */
  readonly showsEpic: boolean;
  readonly pulls: LinkedPulls;
}) {
  const epic = showsEpic ? work.epicOf(ticket) : undefined;
  const parts = work.partsOf(ticket);
  const note = useTicketNote(ticket.id, work.isDone(ticket));
  return (
    <div
      className={styles.card}
      data-agent={note !== undefined || undefined}
      data-open={isOpen || undefined}
    >
      <button type="button" {...handlers} className={styles.about}>
        <span className={styles.title}>{ticket.title}</span>
        {epic && (
          <span className={styles.epic}>
            <EpicDot colour={epic.colour} />
            <span className={styles.cut}>{epic.title}</span>
          </span>
        )}
        {ticket.labels.length > 0 && (
          <span className={styles.labels}>
            {ticket.labels.map((label) => (
              <span key={label} className={styles.label}>
                {label}
              </span>
            ))}
          </span>
        )}
        {(ticket.priority === "urgent" || ticket.due) && (
          <span className={styles.facts}>
            {ticket.priority === "urgent" && (
              <span className={styles.urgent}>Urgent</span>
            )}
            <Due work={work} ticket={ticket} today={today} />
          </span>
        )}
        <span className={styles.facts}>
          <KindMark kind={ticket.kind} />
          <span>{work.keyOf(ticket)}</span>
          {parts.length > 0 && (
            <span
              className={styles.parts}
              aria-label={`${parts.filter(work.isDone).length} of ${parts.length} subtasks done`}
            >
              <Icon name="subtask" />
              {parts.filter(work.isDone).length}/{parts.length}
            </span>
          )}
          <span className={styles.end}>
            <PriorityMark priority={ticket.priority} />
            {pointsOn(work, ticket)}
          </span>
        </span>
        {note && <span className={styles.note}>{note}</span>}
      </button>
      {ticket.pullRequests.map((link) => (
        <PullOfCard key={link.id} link={link} pulls={pulls} />
      ))}
    </div>
  );
}
