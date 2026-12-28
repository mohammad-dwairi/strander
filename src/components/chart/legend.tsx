import styles from "./chart.module.css";
import type { Series } from "./read-chart";

/** Says which color is what, once there is more than one. */
export function Legend({ series }: { readonly series: readonly Series[] }) {
  if (series.length < 2) return null;
  return (
    <div className={styles.legend}>
      {series.map(({ name }, place) => (
        <span key={place}>
          <i data-series={place} />
          {name}
        </span>
      ))}
    </div>
  );
}
