import { type KeyboardEvent, type ReactNode, useRef } from "react";
import {
  Autocomplete,
  Dialog,
  Heading,
  Input,
  Menu,
  MenuItem,
  Modal,
  ModalOverlay,
  SearchField,
  useFilter,
} from "react-aria-components";
import dialog from "./Dialog.module.css";
import { Marked } from "./Marked";
import styles from "./PickDialog.module.css";

export interface PickDialogProps {
  readonly title: string;
  /** What the search looks through, such as "Find a folder". */
  readonly find: string;
  readonly rows: readonly {
    readonly id: string;
    readonly name: string;
    /** What tells it from others of that name, such as where it is. */
    readonly note?: string;
    readonly icon: ReactNode;
  }[];
  readonly noMatch: string;
  /** Hears what is typed, when it is looked for elsewhere: then every row fits. */
  readonly onType?: (text: string) => void;
  readonly onPick: (id: string) => void;
  /** Called when the person leaves with Escape or a press beside it. */
  readonly onClose: () => void;
}

/** One choice from a list, found by typing. Return or a press takes a row, and there is nothing to confirm. */
export function PickDialog({
  title,
  find,
  rows,
  noMatch,
  onType,
  onPick,
  onClose,
}: PickDialogProps) {
  const { contains } = useFilter({ sensitivity: "base" });
  const menu = useRef<HTMLDivElement>(null);
  /** Rows that come after the last letter have none that is chosen. Return takes the first one, which looks chosen then. */
  const takeFirst = (event: KeyboardEvent) => {
    const isWord = event.key === "Enter" && !event.nativeEvent.isComposing;
    if (!onType || !isWord || rows.length === 0) return;
    if (!menu.current?.querySelector("[data-focused]")) onPick(rows[0].id);
  };
  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      className={dialog.overlay}
    >
      <Modal className={dialog.modal}>
        <Dialog className={dialog.dialog}>
          <Heading slot="title" className={dialog.title}>
            {title}
          </Heading>
          <Autocomplete
            filter={onType ? undefined : contains}
            onInputChange={onType}
          >
            <SearchField aria-label={find} autoFocus>
              <Input
                placeholder={find}
                onKeyDownCapture={takeFirst}
                className={styles.find}
              />
            </SearchField>
            <Menu
              ref={menu}
              data-first={onType && true}
              aria-label={title}
              className={styles.menu}
              renderEmptyState={() => (
                <p className={styles.nothing}>{noMatch}</p>
              )}
            >
              {rows.map(({ id, name, note, icon }) => (
                <MenuItem
                  key={id}
                  id={id}
                  textValue={name}
                  className={styles.item}
                  onAction={() => onPick(id)}
                >
                  {icon}
                  <span className={styles.name}>
                    <Marked text={name} marks={[]} />
                  </span>
                  {note && (
                    <span className={styles.note}>
                      <Marked text={note} marks={[]} />
                    </span>
                  )}
                </MenuItem>
              ))}
            </Menu>
          </Autocomplete>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
