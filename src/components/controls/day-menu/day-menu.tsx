import { type CalendarDate, parseDate } from "@internationalized/date";
import { type ReactNode, useRef, useState } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  Dialog,
  Form,
  Heading,
  Menu,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import { typedTime, type TypedTime } from "../../time";
import { Button as PushButton, IconButton } from "../button";
import { TimeField } from "../fields";
import { MenuItem, MenuLine } from "../menu";
import menuStyles from "../menu/menu.module.css";
import styles from "./day-menu.module.css";

export interface DayMenuProps {
  /** What the menu is about, for assistive technology. */
  readonly label: string;
  /** The words of its button, and whether they say something that needs attention or wait for the pointer. */
  readonly children: string;
  readonly tone?: "late" | "set" | "waiting";
  /** The days that are offered by name. */
  readonly days: readonly {
    readonly day: string;
    readonly name: string;
    readonly date: string;
  }[];
  /** The first day that can be chosen, and the one that is, such as "2027-01-11". */
  readonly first: string;
  readonly chosen?: string;
  readonly onChoose: (day: string) => void;
  /** The time of the day, such as "09:30", or null when it has none. Without this, no time can be chosen. */
  readonly time?: string | null;
  readonly onChooseTime?: (time: string | null) => void;
  /** What else can be done, under the days. */
  readonly more?: ReactNode;
}

/** The choice of a day: a few by their name, and any other in a calendar, which takes the place of the menu. */
export function DayMenu({
  label,
  children,
  tone,
  days,
  first,
  chosen,
  onChoose,
  time,
  onChooseTime,
  more,
}: DayMenuProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [isCalendar, setCalendar] = useState(false);
  /** What is typed as the time, while it is asked for. */
  const [typed, setTyped] = useState<TypedTime>();
  const from = parseDate(first);
  const value = chosen && chosen >= first ? parseDate(chosen) : null;
  return (
    <>
      <MenuTrigger>
        <Button
          ref={button}
          aria-label={label}
          data-tone={tone}
          className={styles.button}
        >
          {children}
        </Button>
        <Popover className={menuStyles.popover} placement="bottom end">
          <Menu aria-label={label} className={menuStyles.menu}>
            {days.map(({ day, name, date }) => (
              <MenuItem
                key={day}
                name={name}
                detail={date}
                onAction={() => onChoose(day)}
              />
            ))}
            <MenuItem name="Another day…" onAction={() => setCalendar(true)} />
            {onChooseTime && (
              <>
                <MenuLine />
                <MenuItem
                  name={time ? "Change time…" : "Set a time…"}
                  detail={time ?? undefined}
                  onAction={() => setTyped(typedTime(time ?? ""))}
                />
                {time && (
                  <MenuItem
                    name="Remove time"
                    onAction={() => onChooseTime(null)}
                  />
                )}
              </>
            )}
            {more && <MenuLine />}
            {more}
          </Menu>
        </Popover>
      </MenuTrigger>
      <Popover
        triggerRef={button}
        isOpen={isCalendar}
        onOpenChange={setCalendar}
        className={menuStyles.popover}
        placement="bottom end"
      >
        <Dialog aria-label={label} className={styles.dialog}>
          <Calendar<CalendarDate>
            aria-label="Another day"
            autoFocus
            minValue={from}
            defaultValue={value}
            defaultFocusedValue={value ?? from}
            onChange={(day) => {
              setCalendar(false);
              onChoose(day.toString());
            }}
          >
            <header className={styles.month}>
              <Heading className={styles.name} />
              <IconButton
                slot="previous"
                icon="chevron-left"
                label="Previous"
              />
              <IconButton slot="next" icon="chevron-right" label="Next" />
            </header>
            <CalendarGrid className={styles.grid}>
              {(date) => <CalendarCell date={date} className={styles.day} />}
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
      <Popover
        triggerRef={button}
        isOpen={typed !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setTyped(undefined);
        }}
        className={menuStyles.popover}
        placement="bottom end"
      >
        <Dialog aria-label={label} className={styles.dialog}>
          {typed && (
            <Form
              className={styles.time}
              onSubmit={(event) => {
                event.preventDefault();
                // React has the form around the menu hear of it too, although this one is not in it.
                event.stopPropagation();
                setTyped(undefined);
                onChooseTime?.(typed.time ?? null);
              }}
            >
              <TimeField typed={typed} onType={setTyped} isRequired autoFocus />
              <PushButton kind="primary" type="submit">
                Set time
              </PushButton>
            </Form>
          )}
        </Dialog>
      </Popover>
    </>
  );
}
