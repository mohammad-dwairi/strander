import type { ReactNode } from "react";
import styles from "./ticket-properties.module.css";

/** Whatever its mark is, each value starts at one edge. */
export const Mark = ({ children }: { readonly children: ReactNode }) => (
  <span className={styles.mark}>{children}</span>
);
