import { Checkbox } from "react-aria-components";
import { Icon } from "../../../components/controls";
import styles from "../git.module.css";

export function Check({
  label,
  ...props
}: {
  readonly label: string;
  readonly isSelected: boolean;
  readonly isIndeterminate?: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <Checkbox {...props} aria-label={label} className={styles.check}>
      <Icon name={props.isIndeterminate ? "minus" : "check"} />
    </Checkbox>
  );
}
