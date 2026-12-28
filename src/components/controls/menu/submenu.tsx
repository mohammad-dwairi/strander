import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  Popover,
  SubmenuTrigger,
} from "react-aria-components";
import { Icon } from "../icon";
import styles from "./menu.module.css";

export interface SubmenuProps {
  readonly icon: ReactNode;
  readonly name: string;
  readonly children: ReactNode;
}

/** An item of a menu that opens more of them beside it. */
export function Submenu({ icon, name, children }: SubmenuProps) {
  return (
    <SubmenuTrigger>
      <AriaMenuItem textValue={name} className={styles.item}>
        {icon}
        <span className={styles.name}>{name}</span>
        <span className={styles.end}>
          <Icon name="chevron-right" />
        </span>
      </AriaMenuItem>
      <Popover className={styles.popover} offset={-4} crossOffset={-5}>
        <AriaMenu aria-label={name} className={styles.menu}>
          {children}
        </AriaMenu>
      </Popover>
    </SubmenuTrigger>
  );
}
