import { useState } from "react";
import { Button, Checkbox } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { DayMenu } from "../../components/DayMenu";
import { Icon } from "../../components/Icon";
import { MenuItem } from "../../components/Menu";
import type { Reminder } from "../../ipc/types/Reminder";
import { errorWords } from "../words";
import { dayName, dayOf, nearDays } from "./days";
import styles from "./Home.module.css";
import { useChangeReminder, useDeleteReminder } from "./queries";
import own from "./Reminders.module.css";

export interface RemindersProps {
  readonly workspaceId: string;
  /** The ones of `shownOn`. */
  readonly reminders: readonly Reminder[];
  readonly today: string;
}

/** The reminders that are not done, and those that were done today, by their day. */
export const shownOn = (today: string, reminders: readonly Reminder[]) =>
  reminders
    .filter(({ doneAt }) => !doneAt || dayOf(new Date(doneAt)) === today)
    .toSorted((a, b) => (a.details.day < b.details.day ? -1 : 1));

/** What the person has to think of today, also what is late, and behind one line what comes later. */
export function Reminders({ workspaceId, reminders, today }: RemindersProps) {
  const [isLaterShown, setLaterShown] = useState(false);
  const change = useChangeReminder();
  const remove = useDeleteReminder();
  const isLater = ({ details }: Reminder) => details.day > today;
  const later = reminders.filter(isLater);
  const error = change.error ?? remove.error;

  const list = (label: string, some: readonly Reminder[]) => (
    <ul aria-label={label} className={own.list}>
      {some.map((reminder) => (
        <li key={reminder.id}>
          <Row
            reminder={reminder}
            today={today}
            onChange={(day, isDone) => {
              // The answer has the revision that the next change is made on.
              if (change.isPending) return;
              remove.reset();
              const { id, revision, details } = reminder;
              change.mutate({
                workspaceId,
                id,
                revision,
                details: { ...details, day },
                isDone,
              });
            }}
            onDelete={() => {
              const { id, revision } = reminder;
              change.reset();
              remove.mutate({ workspaceId, id, revision });
            }}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <section className={styles.section}>
      <h2 className={styles.label}>Reminders</h2>
      {error && <Banner>{errorWords(error)}</Banner>}
      {later.length < reminders.length &&
        list(
          "Today",
          reminders.filter((reminder) => !isLater(reminder)),
        )}
      {later.length > 0 && (
        <Button
          aria-expanded={isLaterShown}
          className={own.later}
          onPress={() => setLaterShown(!isLaterShown)}
        >
          {`${later.length} later`}
        </Button>
      )}
      {isLaterShown && later.length > 0 && list("Later", later)}
    </section>
  );
}

function Row({
  reminder: { details, doneAt },
  today,
  onChange,
  onDelete,
}: {
  readonly reminder: Reminder;
  readonly today: string;
  readonly onChange: (day: string, isDone: boolean) => void;
  readonly onDelete: () => void;
}) {
  const { text, day } = details;
  const isDone = doneAt !== null;
  const name = dayName(day, today);
  return (
    <div className={own.row}>
      <Checkbox
        className={own.check}
        isSelected={isDone}
        onChange={(isDone) => onChange(day, isDone)}
      >
        <span className={own.ring}>{isDone && <Icon name="check" />}</span>
        <span className={own.text}>{text}</span>
      </Checkbox>
      <DayMenu
        label={`${name}, change the day of “${text}”`}
        // That it is for today is said by where it is.
        tone={
          day === today
            ? "waiting"
            : day < today && !isDone
              ? "late"
              : undefined
        }
        days={nearDays(today)}
        first={today}
        chosen={day}
        onChoose={(day) => onChange(day, isDone)}
        more={<MenuItem name="Delete reminder" onAction={onDelete} />}
      >
        {name}
      </DayMenu>
    </div>
  );
}
