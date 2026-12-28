import type { ColumnMeaning } from "../../ipc/types/column-meaning";
import styles from "./marks.module.css";

/** The name of a column, in the colour of what it means. */
export function StateWord({
  name,
  meaning,
}: {
  readonly name: string;
  readonly meaning: ColumnMeaning;
}) {
  return (
    <span data-meaning={meaning} className={styles.state}>
      {name}
    </span>
  );
}
