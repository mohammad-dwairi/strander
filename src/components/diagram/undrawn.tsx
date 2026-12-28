import styles from "./sequence/sequence.module.css";

/** A text as it was written, with the reason why it is not drawn. */
export function Undrawn({
  text,
  reason,
}: {
  readonly text: string;
  readonly reason?: string;
}) {
  return (
    <>
      <pre>
        <code>{text}</code>
      </pre>
      {reason && <p className={styles.reason}>{reason}</p>}
    </>
  );
}
