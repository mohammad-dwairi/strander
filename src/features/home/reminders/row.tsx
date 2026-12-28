import { Checkbox } from "react-aria-components";
import { DayMenu, Icon, MenuItem } from "../../../components/controls";
import type { Reminder } from "../../../ipc/types/reminder";
import type { ReminderDetails } from "../../../ipc/types/reminder-details";
import { dueName, nearDays } from "../../../records/reminder";
import own from "./reminders.module.css";

export function Row({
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
