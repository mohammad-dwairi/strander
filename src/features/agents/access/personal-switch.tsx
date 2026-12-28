import type { ReactNode } from "react";
import { Switch } from "react-aria-components";
import styles from "./access.module.css";

export interface PersonalSwitchProps {
  /** What it turns on, for assistive technology: many of them can be on screen. */
  readonly label: string;
  readonly isOn: boolean;
  readonly isDisabled: boolean;
  readonly onChange: (isOn: boolean) => void;
  /** What stands beside it. */
  readonly children?: ReactNode;
}

/** Whether an app may use Personal too. */
export function PersonalSwitch({
  label,
  isOn,
  isDisabled,
  onChange,
  children,
}: PersonalSwitchProps) {
  return (
    <Switch
      aria-label={label}
      className={`${styles.switch} ${styles.small}`}
      isSelected={isOn}
      isDisabled={isDisabled}
      onChange={onChange}
    >
      {children}
      <span className={styles.track}>
        <span className={styles.knob} />
      </span>
    </Switch>
  );
}
