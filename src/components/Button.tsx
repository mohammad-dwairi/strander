import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Tooltip,
  TooltipTrigger,
} from "react-aria-components";
import styles from "./Button.module.css";
import type { ActionId } from "./keymap/actions";
import { useShownKeys } from "./keymap/keymap";
import { Icon, type IconName, LargeIcon, type LargeIconName } from "./Icon";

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

interface CommonProps extends OwnProps {
  /** Names the action, for the tooltip and for assistive technology. */
  readonly label: string;
  /** What does the same by keys, which the person can change. */
  readonly keysOf?: ActionId;
  /** Keys that do the same and stay as they are, such as "⌘Z". */
  readonly fixedKeys?: string;
  /** How many there are, beside the icon. The label says it too. */
  readonly count?: number;
}

/** `isLarge` is for the bars around the panels alone. */
export type IconButtonProps = CommonProps &
  (
    | { readonly icon: IconName; readonly isLarge?: false }
    | { readonly icon: LargeIconName; readonly isLarge: true }
  );

/** An action drawn as an icon alone, which a tooltip names. */
export function IconButton({
  label,
  keysOf,
  fixedKeys,
  count,
  icon,
  isLarge,
  ...props
}: IconButtonProps) {
  const keys = useShownKeys(keysOf) ?? fixedKeys;
  return (
    <TooltipTrigger>
      <AriaButton
        {...props}
        aria-label={label}
        data-large={isLarge}
        className={styles.icon}
      >
        {isLarge ? <LargeIcon name={icon} /> : <Icon name={icon} />}
        {count !== undefined && <span className={styles.count}>{count}</span>}
      </AriaButton>
      <Tooltip className={styles.tooltip}>
        {label}
        {keys && <kbd className={styles.keys}>{keys}</kbd>}
      </Tooltip>
    </TooltipTrigger>
  );
}
