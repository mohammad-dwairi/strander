import { Icon } from "../../components/Icon";
import type { LinkedPullRequest } from "../../ipc/types/LinkedPullRequest";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import { useTicketNote } from "../agents/AgentWork";
import type { LinkedPulls } from "../github/linked";
import { SaidOf } from "../github/Said";
import { dayName } from "../home/days";
import { EpicDot, KindMark, Points, PriorityMark, StateWord } from "./Marks";
import styles from "./TicketCard.module.css";
import type { TicketHandlers } from "./useMoveTickets";
import type { Work } from "./work";

export interface TicketViewProps {
  readonly work: Work;
  readonly ticket: TicketSummary;
  readonly today: string;
  /** Whether it is the one that is open beside the view. */
  readonly isOpen: boolean;
  readonly handlers: TicketHandlers;
}

interface FactsProps {
  readonly work: Work;
  readonly ticket: TicketSummary;
  readonly today: string;
}

/** The day that it is due, which is told apart once it is late. */
function Due({ work, ticket, today }: FactsProps) {
  const { due } = ticket;
  if (!due) return null;
  const isLate = due < today && !work.isDone(ticket);
  return (
    <span
      className={styles.due}
      data-late={isLate || undefined}
      aria-label={`${isLate ? "Late, due" : "Due"} ${dayName(due, today)}`}
    >
      {dayName(due, today)}
    </span>
  );
}

/** Whose points count: they are there in a tracker with sprints alone. */
const pointsOn = ({ tracker }: Work, { points }: TicketSummary) =>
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

/** A pull request that the ticket is linked to, and how far it is. */
function PullOfCard({
  link,
  pulls,
}: {
  readonly link: LinkedPullRequest;
  readonly pulls: LinkedPulls;
}) {
  const said = pulls.said(link);
  const open = pulls.opens(link);
  const about = (
    <>
      <Icon name="pull-request" />
      <span>#{link.number}</span>
      {said && <SaidOf said={said} />}
    </>
  );
  return open ? (
    <button type="button" className={styles.pull} onClick={open}>
      {about}
    </button>
  ) : (
    <span className={styles.pull}>{about}</span>
  );
}

/** A ticket as a row of the backlog or of a list. */
export function TicketRow({
  work,
  ticket,
  today,
  isOpen,
  handlers,
}: TicketViewProps) {
  const epic = work.epicOf(ticket);
  const column = work.columnOf(ticket);
  return (
    <button
      type="button"
      {...handlers}
      className={styles.row}
      data-open={isOpen || undefined}
    >
      <KindMark kind={ticket.kind} />
      <span className={styles.key}>{work.keyOf(ticket)}</span>
      <span className={styles.name}>{ticket.title}</span>
      {ticket.priority === "urgent" && (
        <span className={styles.urgent}>Urgent</span>
      )}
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
      {work.tracker.details.usesSprints && (
        <span className={styles.pointsOfRow}>{pointsOn(work, ticket)}</span>
      )}
    </button>
  );
}
