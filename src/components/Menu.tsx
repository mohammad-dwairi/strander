import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  Header,
  MenuSection as AriaMenuSection,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { IconButton } from "./Button";
import { Icon } from "./Icon";
import styles from "./Menu.module.css";

export interface MenuProps {
  /** What the menu lists. */
  readonly label: string;
  /** The button that opens it. */
  readonly trigger: ReactNode;
  readonly children: ReactNode;
  /** For a menu that something else than its button opens too, such as a press with the right button. */
  readonly isOpen?: boolean;
  readonly onOpenChange?: (isOpen: boolean) => void;
}

/** A list of actions below the button that opens it. */
export function Menu({ label, trigger, children, ...open }: MenuProps) {
  return (
    <MenuTrigger {...open}>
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
  /** The keys that do the same, such as "⌘N". */
  readonly shortcut?: string;
}

export function MenuItem({
  icon,
  name,
  isCurrent,
  shortcut,
  ...props
}: MenuItemProps) {
  return (
    <AriaMenuItem {...props} textValue={name} className={styles.item}>
      {icon}
      <span className={styles.name}>{name}</span>
      {isCurrent && (
        <span className={styles.end}>
          <Icon name="check" />
        </span>
      )}
      {shortcut && <kbd className={styles.end}>{shortcut}</kbd>}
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
