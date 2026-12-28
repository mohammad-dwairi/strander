import type { ReactNode } from "react";
import { Menu as AriaMenu, MenuTrigger, Popover } from "react-aria-components";
import styles from "./menu.module.css";

export interface MenuProps {
  /** What the menu lists. */
  readonly label: string;
  /** The button that opens it. */
  readonly trigger: ReactNode;
  readonly children: ReactNode;
  /** Where it opens from its button. */
  readonly placement?: "bottom start" | "left bottom";
  /** For a menu that something else than its button opens too. */
  readonly isOpen?: boolean;
  readonly onOpenChange?: (isOpen: boolean) => void;
}

/** A list of actions at the button that opens it. */
export function Menu({
  label,
  trigger,
  children,
  placement = "bottom start",
  ...open
}: MenuProps) {
  return (
    <MenuTrigger {...open}>
      {trigger}
      <Popover className={styles.popover} placement={placement}>
        <AriaMenu aria-label={label} className={styles.menu}>
          {children}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}
