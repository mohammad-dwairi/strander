import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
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
import dialog from "../../controls/dialog/dialog.module.css";
import { Marked } from "../marked";
import styles from "./pick-dialog.module.css";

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
  /** What is typed already. */
  readonly typed?: string;
  /** Whether what was typed last is still looked for, so that Return waits for it. */
  readonly isLooking?: boolean;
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
  typed,
  isLooking = false,
  onPick,
  onClose,
}: PickDialogProps) {
  const { contains } = useFilter({ sensitivity: "base" });
  const menu = useRef<HTMLDivElement>(null);
  /** Whether the person pressed Return before what they typed was found. */
  const [isAwaited, setAwaited] = useState(false);
  const pickFirst = useEffectEvent(() => {
    if (rows.length > 0) onPick(rows[0].id);
  });
  useEffect(() => {
    if (isAwaited && !isLooking) pickFirst();
  }, [isAwaited, isLooking]);
  /** Rows that come after the last letter have none that is chosen. Return takes the first one, which looks chosen then. */
  const takeFirst = (event: KeyboardEvent) => {
    const isWord = event.key === "Enter" && !event.nativeEvent.isComposing;
    if (!onType || !isWord) return;
    if (menu.current?.querySelector("[data-focused]")) return;
    if (isLooking) setAwaited(true);
    else if (rows.length > 0) onPick(rows[0].id);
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
            defaultInputValue={typed}
            onInputChange={(text) => {
              setAwaited(false);
              onType?.(text);
            }}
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
