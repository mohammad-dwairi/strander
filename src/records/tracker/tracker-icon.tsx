import { Icon } from "../../components/controls";
import styles from "./marks.module.css";

export function TrackerIcon() {
  return (
    <span className={styles.tracker}>
      <Icon name="tracker" />
    </span>
  );
}
