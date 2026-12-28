import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import { Icon, type IconName } from "../icon";
import styles from "./button.module.css";

export type OwnProps = Omit<
  AriaButtonProps,
  "children" | "className" | "style"
>;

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
