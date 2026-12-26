import type { Measure } from "../../ipc/types/Measure";
import styles from "./ProgressBar.module.css";
import { progressOf } from "./words";

/** How far a goal is, as a line. The words beside it say the same. */
export function ProgressBar({ measure }: { readonly measure: Measure }) {
  return (
    <span aria-hidden className={styles.track}>
      <span
        className={styles.gone}
        style={{ width: `${progressOf(measure) * 100}%` }}
      />
    </span>
  );
}
