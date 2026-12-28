import { Icon } from "../../components/controls";
import styles from "../../features/github/github.module.css";
import type { Said } from "./words";

/** One thing about a pull request, with its sign and its colour. */
export function SaidOf({
  said: { tone, icon, words },
}: {
  readonly said: Said;
}) {
  return (
    <span className={styles.said} data-tone={tone}>
      {icon && <Icon name={icon} />}
      {words}
    </span>
  );
}
