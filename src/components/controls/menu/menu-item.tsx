import type { ReactNode } from "react";
import {
  Keyboard,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  Text,
} from "react-aria-components";
import { type ActionId, useShownKeys } from "../../keymap";
import { Icon } from "../icon";
import styles from "./menu.module.css";

export interface MenuItemProps extends Pick<
  AriaMenuItemProps,
  "id" | "isDisabled" | "onAction"
> {
  readonly icon?: ReactNode;
  readonly name: string;
  /** Whether it is the one that is open. */
  readonly isCurrent?: boolean;
  /** What does the same by keys, which the person can change. */
  readonly keysOf?: ActionId;
  /** Keys that do the same and stay as they are, such as "⌘Z". */
  readonly fixedKeys?: string;
  /** What else tells it from the others, such as the date of a day. */
  readonly detail?: string;
}

export function MenuItem({
  icon,
  name,
  isCurrent,
  keysOf,
  fixedKeys,
  detail,
  ...props
}: MenuItemProps) {
  const keys = useShownKeys(keysOf) ?? fixedKeys;
  return (
    <AriaMenuItem {...props} textValue={name} className={styles.item}>
      {icon}
      <Text slot="label" className={styles.name}>
        {name}
      </Text>
      {isCurrent && (
        <span className={styles.end}>
          <Icon name="check" />
        </span>
      )}
      {detail && (
        <Text slot="description" className={`${styles.end} ${styles.detail}`}>
          {detail}
        </Text>
      )}
      {keys && <Keyboard className={styles.end}>{keys}</Keyboard>}
    </AriaMenuItem>
  );
}
