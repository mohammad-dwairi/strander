import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../../components/controls";
import type { Reminder } from "../../../ipc/types/reminder";
import { silenceWords, useNotifications } from "../../../records/notification";
import {
  dayOf,
  useChangeReminder,
  useDeleteReminder,
} from "../../../records/reminder";
import { errorWords } from "../../../records/words";
import styles from "../home.module.css";
import own from "./reminders.module.css";
import { Row } from "./row";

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
