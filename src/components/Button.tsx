import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Tooltip,
  TooltipTrigger,
} from "react-aria-components";
import styles from "./Button.module.css";
import { Icon, type IconName } from "./Icon";

type OwnProps = Omit<AriaButtonProps, "children" | "className" | "style">;

export interface ButtonProps extends OwnProps {
  /** One `primary` action per view or dialog; `danger` confirms what cannot be undone; `quiet` stands within a text. */
  readonly kind?: "primary" | "secondary" | "danger" | "quiet";
  readonly icon?: IconName;
  /** The words name what happens: "Create project", never "OK". */
  readonly children: string;
}

/** Starts an action. While `isPending`, it ignores presses. */
export function Button({
  kind = "secondary",
  icon,
  children,
  ...props
}: ButtonProps) {
  return (
    <AriaButton {...props} className={`${styles.button} ${styles[kind]}`}>
      {icon && <Icon name={icon} />}
      {children}
    </AriaButton>
  );
}

export interface IconButtonProps extends OwnProps {
  readonly icon: IconName;
  /** Names the action, for the tooltip and for assistive technology. */
  readonly label: string;
  /** The keys that do the same, such as "⌘N". */
  readonly shortcut?: string;
  /** How many there are, beside the icon. The label says it too. */
  readonly count?: number;
}

/** An action drawn as an icon alone, which a tooltip names. */
export function IconButton({
  icon,
  label,
  shortcut,
  count,
  ...props
}: IconButtonProps) {
  return (
    <TooltipTrigger>
      <AriaButton {...props} aria-label={label} className={styles.icon}>
        <Icon name={icon} />
        {count !== undefined && <span className={styles.count}>{count}</span>}
      </AriaButton>
      <Tooltip className={styles.tooltip}>
        {label}
        {shortcut && <kbd className={styles.keys}>{shortcut}</kbd>}
      </Tooltip>
    </TooltipTrigger>
  );
}
