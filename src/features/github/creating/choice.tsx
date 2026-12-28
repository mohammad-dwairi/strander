import { Radio } from "react-aria-components";
import styles from "../github.module.css";

export function Choice({
  value,
  name,
  about,
}: {
  readonly value: string;
  readonly name: string;
  readonly about: string;
}) {
  return (
    <Radio value={value} className={styles.verdict}>
      <span className={styles.dot} />
      <span className={styles.name}>{name}</span>
      <span className={styles.small}>{about}</span>
    </Radio>
  );
}
