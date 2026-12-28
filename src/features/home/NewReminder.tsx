import { useState } from "react";
import { v7 as newId } from "uuid";
import { DayMenu } from "../../components/DayMenu";
import { Dialog } from "../../components/Dialog";
import { TextField, TimeField } from "../../components/Fields";
import { typedTime } from "../../components/time";
import { useNotifications } from "../notifications/queries";
import { silenceWords, whenWords } from "../notifications/words";
import { errorWords } from "../words";
import { clockOf, dayName, dayOf, nearDays } from "./days";
import styles from "./NewReminder.module.css";
import { useCreateReminder } from "./queries";

export interface NewReminderProps {
  /** The id of Personal, which every reminder is in. */
  readonly personalId: string;
  readonly now: Date;
  /** Whether the person is there, and sees it once it is set. */
  readonly isThere: boolean;
  readonly onClose: () => void;
}

/** Asks for a reminder, wherever the person is. */
export function NewReminder({
  personalId,
  now,
  isThere,
  onClose,
}: NewReminderProps) {
  const [id] = useState(() => newId());
  const [text, setText] = useState("");
  const today = dayOf(now);
  const [day, setDay] = useState(today);
  const [typed, setTyped] = useState(() => typedTime());
  const notifications = useNotifications();
  const help =
    notifications?.standing === "unavailable"
      ? undefined
      : (silenceWords(notifications) ??
        whenWords({ day, time: typed.time }, { today, clock: clockOf(now) }));
  const { mutate, isPending, error } = useCreateReminder();
  return (
    <Dialog
      title="New reminder"
      action="Set reminder"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        mutate(
          {
            workspaceId: personalId,
            id,
            details: {
              text: text.trim(),
              day: day < today ? today : day,
              time: typed.time ?? null,
            },
          },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="What to think of"
        value={text}
        onChange={setText}
        validate={(text) => (text.trim() ? null : "Say what to remind you of.")}
        maxLength={300}
        autoFocus
      />
      <div className={styles.day}>
        <span>Day</span>
        <DayMenu
          label={`${dayName(day, today)}, change the day`}
          tone="set"
          days={nearDays(today)}
          first={today}
          chosen={day}
          onChoose={setDay}
        >
          {dayName(day, today)}
        </DayMenu>
      </div>
      <TimeField typed={typed} onType={setTyped} help={help} />
      {!isThere && (
        <p className={styles.where}>It will be on Home of Personal.</p>
      )}
    </Dialog>
  );
}
