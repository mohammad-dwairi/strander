import type { ReactNode } from "react";
import { Button as RowButton } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Banner, WritingField } from "../../../../components/controls";
import { Editor } from "../../../../components/editor";
import type { TicketSummary } from "../../../../ipc/types/ticket-summary";
import type { TrackerAt } from "../../../../ipc/types/tracker-at";
import {
  KindMark,
  StateWord,
  type TicketTask,
  type TicketWritings,
  useTicketTask,
  useTicketWriting,
  type Work,
} from "../../../../records/tracker";
import { errorWords } from "../../../../records/words";
import { Attachments } from "./attachments";
import { Comments } from "./comments";
import { Criteria } from "./criteria";
import { Heading } from "./heading";
import { MOST_TITLE } from "./limits";
import { doneOf, Subtasks } from "./subtasks";
import styles from "./ticket-body.module.css";

export interface TicketBodyProps {
  readonly tracker: TrackerAt;
  readonly work: Work;
  readonly summary: TicketSummary;
  readonly writings: TicketWritings;
  readonly now: Date;
  /** Whether it stands beside a board, where there is less room, with its properties between its texts. */
  readonly isBeside?: boolean;
  readonly children?: ReactNode;
  readonly onOpen: (id: string) => void;
}

/** What a ticket says: its title and its description, what makes it done, its parts, and what was said about it. */
export function TicketBody({
  tracker,
  work,
  summary,
  writings,
  now,
  isBeside = false,
  children,
  onOpen,
}: TicketBodyProps) {
  const { id, kind } = summary;
  const { ticket, writing, failure, onRetry } = useTicketWriting(
    tracker,
    id,
    writings,
  );
  const task = useTicketTask(tracker);
  /** Does something, and says whether it could. */
  const run = (what: TicketTask, of = id) =>
    task.mutateAsync({ id: of, ...what }).then(
      () => true,
      () => false,
    );
  const parts = work.partsOf(summary);

  return (
    <div className={styles.body} data-beside={isBeside || undefined}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && (
        <>
          <div
            role="heading"
            aria-level={isBeside ? 3 : 1}
            aria-label={writing.draft.title.trim() || "No title"}
            className={styles.title}
          >
            <WritingField
              label="Title"
              isLine
              value={writing.draft.title}
              onChange={(title) => writings.change(id, { title })}
              maxLength={MOST_TITLE}
              placeholder="Title"
            />
          </div>
          {!writing.draft.title.trim() && (
            <p role="status" className={styles.nothing}>
              It keeps its last title until you give it another.
            </p>
          )}
          <div className={styles.description}>
            <Editor
              label="Description"
              text={writing.draft.description}
              onChange={(description) => writings.change(id, { description })}
              level={3}
              placeholder="Describe it"
              maxLength={100_000}
              isInCard={isBeside}
            />
          </div>
        </>
      )}
      {children}
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      {ticket && kind !== "epic" && (
        <Criteria criteria={ticket.criteria} onTask={run} />
      )}
      {kind === "epic" && (
        <section aria-label="Items">
          <Heading note={parts.length > 0 ? doneOf(work, parts) : undefined}>
            Items
          </Heading>
          {parts.length === 0 && (
            <p className={styles.nothing}>
              Nothing is in this epic yet. An item names its epic among its
              properties.
            </p>
          )}
          <ul className={styles.items}>
            {parts.map((part) => (
              <li key={part.id}>
                <RowButton
                  className={styles.item}
                  onPress={() => onOpen(part.id)}
                >
                  <KindMark kind={part.kind} />
                  <span className={styles.key}>{work.keyOf(part)}</span>
                  <span className={styles.name}>{part.title}</span>
                  <StateWord {...work.columnOf(part)} />
                </RowButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      {kind !== "epic" && kind !== "subtask" && (
        <Subtasks
          work={work}
          parts={parts}
          onOpen={onOpen}
          onDone={(part, isDone) =>
            run(
              {
                do: "arrange",
                properties: [
                  {
                    name: "column",
                    value: work.columnFor(isDone ? "done" : "to-do").id,
                  },
                ],
              },
              part.id,
            )
          }
          onAdd={(title) =>
            run(
              { do: "create", start: { kind: "subtask", title, partOf: id } },
              newId(),
            )
          }
        />
      )}
      {ticket && (
        <section aria-label="Attachments">
          <Heading>Attachments</Heading>
          <Attachments
            tracker={tracker}
            ticketId={id}
            attachments={ticket.attachments}
          />
        </section>
      )}
      {ticket && (
        <Comments
          id={id}
          comments={ticket.comments}
          writings={writings}
          now={now}
          isSending={task.isPending}
          onTask={run}
        />
      )}
    </div>
  );
}
