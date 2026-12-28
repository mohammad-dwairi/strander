import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button, Checkbox } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { DayMenu } from "../../components/DayMenu";
import { Icon } from "../../components/Icon";
import { MenuItem } from "../../components/Menu";
import type { Reminder } from "../../ipc/types/Reminder";
import type { ReminderDetails } from "../../ipc/types/ReminderDetails";
import { useNotifications } from "../notifications/queries";
import { silenceWords } from "../notifications/words";
import { errorWords } from "../words";
import { dayOf, dueName, nearDays } from "./days";
import styles from "./Home.module.css";
import { useChangeReminder, useDeleteReminder } from "./queries";
import own from "./Reminders.module.css";

export interface RemindersProps {
  readonly workspaceId: string;
  /** The ones of `shownOn`. */
  readonly reminders: readonly Reminder[];
  readonly today: string;
  /** What the person pressed a notification about: one of them, or all. */
  readonly sought?: Sought;
  /** Called once it is in sight. */
  readonly onFound: () => void;
}

export interface Sought {
  readonly id: string | null;
}

/** What sorts by its day, and those of one day by their time. One without a time is for the whole day, so it is first. */
const orderOf = ({ details: { day, time } }: Reminder) =>
  `${day} ${time ?? ""}`;

/** How long the row that a notification led to is marked, in milliseconds. */
const MARKED = 2400;

/** The reminders that are not done, and those that were done today, by their day and time. */
export const shownOn = (today: string, reminders: readonly Reminder[]) =>
  reminders
    .filter(({ doneAt }) => !doneAt || dayOf(new Date(doneAt)) === today)
    .toSorted((a, b) => (orderOf(a) < orderOf(b) ? -1 : 1));

/** What the person has to think of today, also what is late, and behind one line what comes later. */
export function Reminders({
  workspaceId,
  reminders,
  today,
  sought,
  onFound,
}: RemindersProps) {
  const [isLaterShown, setLaterShown] = useState(false);
  const change = useChangeReminder();
  const remove = useDeleteReminder();
  const silence = silenceWords(useNotifications());
  const section = useRef<HTMLElement>(null);
  const found = useEffectEvent(onFound);
  useEffect(() => {
    if (!sought) return;
    section.current?.scrollIntoView({ block: "nearest" });
    const row = [...section.current!.querySelectorAll("li")].find(
      ({ dataset }) => dataset.id === sought.id,
    );
    row?.querySelector("input")?.focus();
    row?.animate(
      [
        { backgroundColor: "var(--bg-row-selected)" },
        { backgroundColor: "transparent" },
      ],
      MARKED,
    );
    found();
  }, [sought]);
  const isLater = ({ details }: Reminder) => details.day > today;
  const later = reminders.filter(isLater);
  const error = change.error ?? remove.error;

  const list = (label: string, some: readonly Reminder[]) => (
    <ul aria-label={label} className={own.list}>
      {some.map((reminder) => (
        <li key={reminder.id} data-id={reminder.id}>
          <Row
            reminder={reminder}
            today={today}
            onChange={(due, isDone) => {
              // The answer has the revision that the next change is made on.
              if (change.isPending) return;
              remove.reset();
              const { id, revision, details } = reminder;
              change.mutate({
                workspaceId,
                id,
                revision,
                details: { ...details, ...due },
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
    <section ref={section} className={styles.section}>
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
      {silence && reminders.some(({ doneAt }) => !doneAt) && (
        <p className={own.silence}>{silence}</p>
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
  /** Changes what is given of its day and time, and whether it is done. */
  readonly onChange: (
    due: Partial<Pick<ReminderDetails, "day" | "time">>,
    isDone: boolean,
  ) => void;
  readonly onDelete: () => void;
}) {
  const { text, day, time } = details;
  const isDone = doneAt !== null;
  const name = dueName(details, today);
  return (
    <div className={own.row}>
      <Checkbox
        className={own.check}
        isSelected={isDone}
        onChange={(isDone) => onChange({}, isDone)}
      >
        <span className={own.ring}>{isDone && <Icon name="check" />}</span>
        <span className={own.text}>{text}</span>
      </Checkbox>
      <DayMenu
        label={`${name}, change the day of “${text}”`}
        // That it is for today is said by where it is.
        tone={
          day === today && !time
            ? "waiting"
            : day < today && !isDone
              ? "late"
              : undefined
        }
        days={nearDays(today)}
        first={today}
        chosen={day}
        onChoose={(day) => onChange({ day }, isDone)}
        time={time}
        onChooseTime={(time) => onChange({ time }, isDone)}
        more={<MenuItem name="Delete reminder" onAction={onDelete} />}
      >
        {day === today && time ? time : name}
      </DayMenu>
    </div>
  );
}
