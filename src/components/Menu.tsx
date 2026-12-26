import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { Icon } from "./Icon";
import styles from "./Menu.module.css";

export interface MenuProps {
  /** What the menu lists. */
  readonly label: string;
  /** The button that opens it. */
  readonly trigger: ReactNode;
  readonly children: ReactNode;
}

/** A list of actions below the button that opens it. */
export function Menu({ label, trigger, children }: MenuProps) {
  return (
    <MenuTrigger>
      {trigger}
      <Popover className={styles.popover} placement="bottom start">
        <AriaMenu aria-label={label} className={styles.menu}>
          {children}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}

export interface MenuItemProps extends Pick<
  AriaMenuItemProps,
  "id" | "isDisabled" | "onAction"
> {
  readonly icon: ReactNode;
  readonly name: string;
  /** Whether it is the one that is open. */
  readonly isCurrent?: boolean;
}

export function MenuItem({ icon, name, isCurrent, ...props }: MenuItemProps) {
  return (
    <AriaMenuItem {...props} textValue={name} className={styles.item}>
      {icon}
      <span className={styles.name}>{name}</span>
      {isCurrent && (
        <span className={styles.end}>
          <Icon name="check" />
        </span>
      )}
    </AriaMenuItem>
  );
}

/** A line between two groups of items. */
export function MenuLine() {
  return <Separator className={styles.separator} />;
}
