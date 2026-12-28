import styles from "./marks.module.css";

/** The square in the colour of an epic. */
export function EpicDot({ colour }: { readonly colour?: string | null }) {
  return (
    <span
      aria-hidden
      data-colour={colour ?? undefined}
      className={styles.dot}
    />
  );
}
