import type { ReactNode } from "react";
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
import styles from "./FindMenu.module.css";
import { Icon } from "./Icon";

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
}

/** A choice among records, of which there can be many: a menu that is searched by typing. */
export function FindMenu({ label, trigger, rows, onPick }: FindMenuProps) {
  const { contains } = useFilter({ sensitivity: "base" });
  return (
    <DialogTrigger>
      {trigger}
      <Popover className={styles.popover} placement="bottom end">
        <Dialog aria-label={label} className={styles.picker}>
          {({ close }) => (
            <Autocomplete filter={contains}>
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
                {rows.map(({ id, name, icon, isCurrent }) => (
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
            </Autocomplete>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
