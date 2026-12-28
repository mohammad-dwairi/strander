import type { ReactNode } from "react";
import {
  Button,
  Menu as AriaMenu,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import styles from "./menu.module.css";

export interface ContextMenuProps {
  /** What the menu lists. */
  readonly label: string;
  /** Where its corner is, in the window. */
  readonly at: { readonly x: number; readonly y: number };
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** A list of actions beside the pointer, for a press with the right button. */
export function ContextMenu({
  label,
  at,
  onClose,
  children,
}: ContextMenuProps) {
  return (
    <MenuTrigger isOpen onOpenChange={onClose}>
      <Button
        excludeFromTabOrder
        aria-label={label}
        className={styles.corner}
        style={{ left: at.x, top: at.y }}
      />
      <Popover
        className={styles.popover}
        placement="bottom start"
        // Beside the pointer and not under it, so that letting go of the button chooses nothing.
        offset={2}
        crossOffset={2}
      >
        <AriaMenu aria-label={label} className={styles.menu} autoFocus="first">
          {children}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}
