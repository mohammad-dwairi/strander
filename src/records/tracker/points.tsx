import styles from "./marks.module.css";

export function Points({ points }: { readonly points: number }) {
  return (
    <span
      role="img"
      aria-label={`${points} ${points === 1 ? "point" : "points"}`}
      className={styles.points}
    >
      {points}
    </span>
  );
}
