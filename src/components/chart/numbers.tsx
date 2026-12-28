import styles from "./chart.module.css";
import type { ChartData } from "./read-chart";

export function Numbers({ names, series, written }: ChartData) {
  const [now, before] = series;
  return (
    <div className={styles.numbers}>
      {names.map((name, row) => {
        const [is, was] = [now.values[row]!, before?.values[row]];
        const most = Math.max(Math.abs(is), Math.abs(was ?? 0)) || 1;
        return (
          <div key={row}>
            <div>{name}</div>
            <div className={styles.number}>{written[row][0]}</div>
            {was !== undefined && (
              <>
                <div aria-hidden className={styles.pair}>
                  {[is, was].map((value, place) => (
                    <i
                      key={place}
                      style={{ width: `${(100 * Math.abs(value)) / most}%` }}
                    />
                  ))}
                </div>
                <div className={styles.before}>
                  {written[row][1]} {before.name.toLowerCase()}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
