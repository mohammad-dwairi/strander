import type { ReactNode } from "react";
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
import styles from "./PickDialog.module.css";

export interface PickDialogProps {
  readonly title: string;
  /** What the search looks through, such as "Find a folder". */
  readonly find: string;
  readonly rows: readonly {
    readonly id: string;
    readonly name: string;
    readonly icon: ReactNode;
  }[];
  readonly noMatch: string;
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
  onPick,
  onClose,
}: PickDialogProps) {
  const { contains } = useFilter({ sensitivity: "base" });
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
          <Autocomplete filter={contains}>
            <SearchField aria-label={find} autoFocus>
              <Input placeholder={find} className={styles.find} />
            </SearchField>
            <Menu
              aria-label={title}
              className={styles.menu}
              renderEmptyState={() => (
                <p className={styles.nothing}>{noMatch}</p>
              )}
            >
              {rows.map(({ id, name, icon }) => (
                <MenuItem
                  key={id}
                  id={id}
                  textValue={name}
                  className={styles.item}
                  onAction={() => onPick(id)}
                >
                  {icon}
                  <span className={styles.name}>{name}</span>
                </MenuItem>
              ))}
            </Menu>
          </Autocomplete>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
