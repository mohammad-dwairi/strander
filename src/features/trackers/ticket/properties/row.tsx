import type { ReactNode } from "react";
import styles from "./ticket-properties.module.css";

export function Row({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <span className={styles.name}>{name}</span>
      {children}
    </div>
  );
}
