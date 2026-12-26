import { type CalendarDate, parseDate } from "@internationalized/date";
import { type ReactNode, useRef, useState } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  Dialog,
  Heading,
  MenuTrigger,
  Menu,
  Popover,
} from "react-aria-components";
import { IconButton } from "./Button";
import styles from "./DayMenu.module.css";
import { MenuItem, MenuLine } from "./Menu";
import menuStyles from "./Menu.module.css";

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
  more,
}: DayMenuProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [isCalendar, setCalendar] = useState(false);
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
    </>
  );
}
