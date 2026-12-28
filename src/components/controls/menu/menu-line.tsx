import { Separator } from "react-aria-components";
import styles from "./menu.module.css";

/** A line between two groups of items. */
export function MenuLine() {
  return <Separator className={styles.separator} />;
}
