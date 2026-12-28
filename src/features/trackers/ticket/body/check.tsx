import { Checkbox } from "react-aria-components";
import { Icon } from "../../../../components/controls";
import styles from "./ticket-body.module.css";

export function Check({
  label,
  ...props
}: {
  readonly label: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <Checkbox {...props} aria-label={label} className={styles.check}>
      <span className={styles.box}>
        <Icon name="check" />
      </span>
    </Checkbox>
  );
}
