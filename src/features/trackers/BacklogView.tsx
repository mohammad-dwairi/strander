import { type ReactNode, useState } from "react";
import { Button } from "../../components/Button";
import { MenuItem, MoreMenu } from "../../components/Menu";
import { Icon } from "../../components/Icon";
import type { Sprint } from "../../ipc/types/Sprint";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import styles from "./BacklogView.module.css";
import { useShown, type ViewProps } from "./BoardView";
import { NewLine } from "./NewLine";
import { MOST_TITLE } from "./TicketBody";
import { TicketRow } from "./TicketCard";
import { daysWords, resultWords } from "./ticketWords";
import { useMoveTickets } from "./useMoveTickets";
import { count, found, pointsOf, type Target } from "./work";

/** What a person asks for about a sprint from the backlog. */
export type SprintAsk = "edit" | "start" | "finish" | "delete";

export interface BacklogViewProps extends Omit<ViewProps, "tickets"> {
  readonly find: string;
  /** The list whose field for a new ticket is open. */
  readonly addingTo?: string;
  readonly onAddingTo: (
    change: (id: string | undefined) => string | undefined,
  ) => void;
  readonly onSprint: (ask: SprintAsk, sprint: Sprint) => void;
  /** Plans another sprint. */
  readonly onPlan: () => void;
}

interface Section extends Target {
  readonly name: string;
  readonly note: string;
  readonly sprint?: Sprint;
  readonly empty: string;
  /** What a ticket that is made here starts with. */
  readonly start: readonly TicketProperty[];
  readonly action?: ReactNode;
}

/** The id of the list with what is in no sprint. */
export const BACKLOG = "backlog";

/**
 * All of a tracker in lists. With sprints: the one that runs, the planned ones and the backlog, which tickets are planned
 * between. Without them: a list for each column.
 */
export function BacklogView({
  work,
  find,
  today,
  openId,
  onTask,
  onCreate,
  onOpen,
  onOpenTab,
  onDelete,
  addingTo,
  onAddingTo,
  onSprint,
  onPlan,
}: BacklogViewProps) {
  const { tracker, columns, running, openSprints, finished } = work;
  const { usesSprints } = tracker.details;
  const [isPastShown, setPastShown] = useState(false);
  const more = useShown();
  const tickets = found(work, work.work, find);

  const ofSprint = (sprint: Sprint): Section => {
    const { id, number, state, details } = sprint;
    const mine = tickets.filter((ticket) => work.sprintOf(ticket)?.id === id);
    const isRunning = state === "running";
    const points = pointsOf(mine);
    return {
      id,
      name: `Sprint ${number}`,
      sprint,
      tickets: mine,
      note: [
        details.days && daysWords(details.days, today),
        count(mine.length),
        isRunning
          ? `${pointsOf(mine.filter(work.isDone))} of ${count(points, "point")}`
          : count(points, "point"),
      ]
        .filter(Boolean)
        .join(" · "),
      empty: "Drag items here to plan this sprint.",
      change: ({ sprintId }) =>
        sprintId === id ? [] : [{ name: "sprint", value: id }],
      start: [{ name: "sprint", value: id }],
      action: (
        <>
          {isRunning && (
            <Button onPress={() => onSprint("finish", sprint)}>
              Finish sprint…
            </Button>
          )}
          {!running && mine.length > 0 && (
            <Button kind="primary" onPress={() => onSprint("start", sprint)}>
              Start sprint…
            </Button>
          )}
          <MoreMenu>
            <MenuItem
              icon={<Icon name="pencil" />}
              name="Goal and dates…"
              onAction={() => onSprint("edit", sprint)}
            />
            {!isRunning && (
              <MenuItem
                icon={<Icon name="trash" />}
                name="Delete sprint…"
                onAction={() => onSprint("delete", sprint)}
              />
            )}
          </MoreMenu>
        </>
      ),
    };
  };
  const inBacklog = (): Section => {
    // What is done is out of the way, unless it is looked for.
    const mine = tickets.filter(
      (ticket) =>
        !work.sprintOf(ticket) && (find.trim() !== "" || !work.isDone(ticket)),
    );
    return {
      id: BACKLOG,
      name: "Backlog",
      tickets: mine,
      note: `${count(mine.length)} · ${count(pointsOf(mine), "point")}`,
      empty: find.trim()
        ? "Nothing here has these words."
        : "Nothing waits here.",
      change: (ticket) =>
        work.sprintOf(ticket) ? [{ name: "sprint", value: null }] : [],
      start: [],
      action: <Button onPress={onPlan}>Plan a sprint</Button>,
    };
  };
  const sections: readonly Section[] = usesSprints
    ? [...openSprints.map(ofSprint), inBacklog()]
    : columns.map(({ id, name }): Section => {
        const mine = tickets.filter(({ columnId }) => columnId === id);
        return {
          id,
          name,
          tickets: mine,
          note: count(mine.length),
          empty: "Nothing here.",
          change: ({ columnId }) =>
            columnId === id ? [] : [{ name: "column", value: id }],
          start: [{ name: "column", value: id }],
        };
      });
  const { handlers, over } = useMoveTickets({
    work,
    targets: sections,
    beside: (id, by) =>
      sections[sections.findIndex((section) => section.id === id) + by]?.id,
    onTask,
    onOpen,
    onOpenTab,
    onDelete,
  });

  return (
    <div data-scroller className={styles.scroller}>
      {sections.map((section) => (
        <section
          key={section.id}
          aria-label={section.name}
          data-target={section.id}
          className={styles.section}
        >
          <header className={styles.header}>
            <h2 className={styles.name}>{section.name}</h2>
            {section.sprint?.state === "running" && (
              <span className={styles.badge}>Running</span>
            )}
            <span className={styles.note}>{section.note}</span>
            {section.action}
          </header>
          {section.sprint?.details.goal && (
            <p className={`selectable ${styles.goal}`}>
              {section.sprint.details.goal}
            </p>
          )}
          <ul aria-label={section.name} className={styles.rows}>
            {section.tickets.slice(0, more.shown(section.id)).map((ticket) => (
              <li key={ticket.id}>
                <TicketRow
                  work={work}
                  ticket={ticket}
                  today={today}
                  isOpen={ticket.id === openId}
                  handlers={handlers(ticket, section)}
                />
              </li>
            ))}
          </ul>
          {more.button(section)}
          {section.tickets.length === 0 && (
            <p className={styles.empty}>{section.empty}</p>
          )}
          <NewLine
            label="Add an item"
            placeholder="What needs doing? Return adds it"
            maxLength={MOST_TITLE}
            isOpen={addingTo === section.id}
            onOpenChange={(isOpen) =>
              onAddingTo((id) =>
                isOpen ? section.id : id === section.id ? undefined : id,
              )
            }
            onAdd={(title) => onCreate(title, section.start)}
          />
        </section>
      ))}
      {usesSprints && finished.length > 0 && (
        <section aria-label="Finished sprints" className={styles.past}>
          <h2 className={styles.pastName}>Finished sprints</h2>
          <ul className={styles.rows}>
            {finished
              .slice(0, isPastShown ? undefined : FEW)
              .map(({ id, number, details, result }) => (
                <li key={id} className={styles.finished}>
                  <span className={styles.name}>Sprint {number}</span>
                  <span className={styles.note}>
                    {[
                      details.days && daysWords(details.days, today),
                      details.goal,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {result && <span>{resultWords(result)}</span>}
                </li>
              ))}
          </ul>
          {finished.length > FEW && !isPastShown && (
            <Button kind="quiet" onPress={() => setPastShown(true)}>
              {`Show all ${finished.length}`}
            </Button>
          )}
        </section>
      )}
      {over}
    </div>
  );
}

/** How many of the finished sprints are shown until the person asks for all. */
const FEW = 5;
