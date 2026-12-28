import styles from "./ticket-body.module.css";

export function Heading({
  children,
  note,
}: {
  readonly children: string;
  readonly note?: string;
}) {
  return (
    <h2 className={styles.heading}>
      {children}
      {note && <span className={styles.note}>{note}</span>}
    </h2>
  );
}
