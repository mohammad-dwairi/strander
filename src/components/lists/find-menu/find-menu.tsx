import { type ReactNode, useState } from "react";
import {
  Autocomplete,
  Dialog,
  DialogTrigger,
  Input,
  Menu,
  MenuItem,
  Popover,
  SearchField,
  useFilter,
} from "react-aria-components";
import { Icon } from "../../controls";
import styles from "./find-menu.module.css";

export interface FindMenuProps {
  /** What is chosen. */
  readonly label: string;
  /** The button that opens it. */
  readonly trigger: ReactNode;
  readonly rows: readonly {
    readonly id: string;
    readonly name: string;
    readonly icon?: ReactNode;
    /** Whether it is the one that is chosen now. */
    readonly isCurrent?: boolean;
  }[];
  readonly onPick: (id: string) => void;
  /** Called when it opens and closes, for rows that are read only then. */
  readonly onOpenChange?: (isOpen: boolean) => void;
  readonly placement?: "bottom start" | "bottom end";
}

/** How many rows are drawn at once. */
const MOST = 100;

/** A choice among records, of which there can be many: a menu that is searched by typing. */
export function FindMenu({
  label,
  trigger,
  rows,
  onPick,
  onOpenChange,
  placement = "bottom end",
}: FindMenuProps) {
  const [find, setFind] = useState("");
  const { contains } = useFilter({ sensitivity: "base" });
  const found = rows.filter(({ name }) => contains(name, find));
  const more = found.length - MOST;
  return (
    <DialogTrigger
      onOpenChange={(isOpen) => {
        setFind("");
        onOpenChange?.(isOpen);
      }}
    >
      {trigger}
      <Popover className={styles.popover} placement={placement}>
        <Dialog aria-label={label} className={styles.picker}>
          {({ close }) => (
            <Autocomplete inputValue={find} onInputChange={setFind}>
              <SearchField aria-label="Find by name" autoFocus>
                <Input placeholder="Find by name" className={styles.find} />
              </SearchField>
              <Menu
                aria-label="Names"
                className={styles.menu}
                renderEmptyState={() => (
                  <p className={styles.nothing}>Nothing has that name.</p>
                )}
              >
                {found.slice(0, MOST).map(({ id, name, icon, isCurrent }) => (
                  <MenuItem
                    key={id}
                    id={id}
                    textValue={name}
                    className={styles.item}
                    onAction={() => {
                      onPick(id);
                      close();
                    }}
                  >
                    {icon}
                    <span className={styles.name}>{name}</span>
                    {isCurrent && (
                      <span className={styles.end}>
                        <Icon name="check" />
                      </span>
                    )}
                  </MenuItem>
                ))}
              </Menu>
              {more > 0 && (
                <p className={styles.nothing}>
                  {more} more. Type to find them.
                </p>
              )}
            </Autocomplete>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
