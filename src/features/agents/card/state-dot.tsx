import styles from "./agents.module.css";

export function StateDot({ state }: { readonly state: string }) {
  return <span aria-hidden data-state={state} className={styles.dot} />;
}
