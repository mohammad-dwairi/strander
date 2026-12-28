import { Radio } from "react-aria-components";
import type { Verdict } from "../../../ipc/types/verdict";
import styles from "../github.module.css";

export function Choice({
  value,
  name,
  about,
  isDisabled = false,
}: {
  readonly value: Verdict;
  readonly name: string;
  readonly about: string;
  readonly isDisabled?: boolean;
}) {
  return (
    <Radio value={value} isDisabled={isDisabled} className={styles.verdict}>
      <span className={styles.dot} />
      <span className={styles.name}>{name}</span>
      <span className={styles.small}>{about}</span>
    </Radio>
  );
}
