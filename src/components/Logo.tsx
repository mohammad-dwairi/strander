import icon from "../../src-tauri/icons/icon.svg";
import styles from "./Logo.module.css";

/** The icon of the app, with a faint glow of its own colours around it. */
export function Logo() {
  return (
    <div className={styles.logo}>
      <img className={styles.glow} src={icon} alt="" />
      <img className={styles.icon} src={icon} alt="Strander" />
    </div>
  );
}
