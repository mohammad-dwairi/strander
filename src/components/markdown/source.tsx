import styles from "./markdown.module.css";

/** A text as it was written, in the place of one that cannot be drawn. */
export function Source({ text }: { readonly text: string }) {
  return (
    <div className={styles.text}>
      <p className={styles.address}>
        Strander could not lay this text out, so it is shown as it was written.
      </p>
      <pre>{text}</pre>
    </div>
  );
}
