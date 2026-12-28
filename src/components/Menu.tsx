import type { ReactNode } from "react";
import {
  Button,
  Keyboard,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  Header,
  MenuSection as AriaMenuSection,
  MenuTrigger,
  Popover,
  Separator,
  SubmenuTrigger,
  Text,
} from "react-aria-components";
import { IconButton } from "./Button";
import { Icon } from "./Icon";
import type { ActionId } from "./keymap/actions";
import { useShownKeys } from "./keymap/keymap";
import styles from "./Menu.module.css";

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

/** What is done seldom with what is on screen, behind one quiet button. */
export function MoreMenu({ children }: { readonly children: ReactNode }) {
  return (
    <Menu label="More" trigger={<IconButton icon="more" label="More" />}>
      {children}
    </Menu>
  );
}

/** A line between two groups of items. */
export function MenuLine() {
  return <Separator className={styles.separator} />;
}

/** Items that belong together, under a heading that says what they are. */
export function MenuSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <AriaMenuSection>
      <Header className={styles.heading}>{title}</Header>
      {children}
    </AriaMenuSection>
  );
}
