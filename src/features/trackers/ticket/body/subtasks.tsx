import { useState } from "react";
import { Button as RowButton } from "react-aria-components";
import type { TicketSummary } from "../../../../ipc/types/ticket-summary";
import { StateWord, type Work } from "../../../../records/tracker";
import { NewLine } from "../../new-line";
import { Check } from "./check";
import { Heading } from "./heading";
import { MOST_TITLE } from "./limits";
import styles from "./ticket-body.module.css";

export const doneOf = ({ isDone }: Work, tickets: readonly TicketSummary[]) =>
  `${tickets.filter(isDone).length} of ${tickets.length} done`;

/** The parts of a ticket, which have a key each. A tick puts one into the column for what is done. */
export function Subtasks({
  work,
  parts,
  onOpen,
  onDone,
  onAdd,
}: {
  readonly work: Work;
  readonly parts: readonly TicketSummary[];
  readonly onOpen: (id: string) => void;
  readonly onDone: (part: TicketSummary, isDone: boolean) => Promise<boolean>;
  readonly onAdd: (title: string) => Promise<boolean>;
}) {
  const [isAdding, setAdding] = useState(false);
  return (
    <section aria-label="Subtasks">
      <Heading note={parts.length > 0 ? doneOf(work, parts) : undefined}>
        Subtasks
      </Heading>
      <ul className={styles.lines}>
        {parts.map((part) => {
          const isDone = work.isDone(part);
          const column = work.columnOf(part);
          return (
            <li
              key={part.id}
              className={styles.line}
              data-done={isDone || undefined}
            >
              <Check
                label={part.title}
                isSelected={isDone}
                onChange={(isDone) => void onDone(part, isDone)}
              />
              <RowButton
                className={styles.part}
                onPress={() => onOpen(part.id)}
              >
                <span className={styles.key}>{work.keyOf(part)}</span>
                <span className={styles.name}>{part.title}</span>
                {column.meaning === "doing" && <StateWord {...column} />}
              </RowButton>
            </li>
          );
        })}
      </ul>
      <NewLine
        label="Add a subtask"
        placeholder="What is a part of it?"
        maxLength={MOST_TITLE}
        isOpen={isAdding}
        onOpenChange={setAdding}
        onAdd={onAdd}
      />
    </section>
  );
}
